// Validate exactly the staged Git blobs, even if the working tree has changed.
import { execFileSync } from 'node:child_process'
const git = (...args) => execFileSync('git', args, { maxBuffer: 32 * 1024 * 1024 })
const entries = git('ls-files', '--stage', '-z').toString().split('\0').filter(Boolean)
const allow =
  /^(?:(?:src|server|tests|scripts)\/[\w./-]+\.(?:mjs|jsx?|tsx?|css)|templates\/(?:example|artigo|relatorio|ieee|abnt|slides)\/[\w./-]+\.(?:tex|bib)|templates\/example\/figuras\/(?:sinal|espectro)\.png|public\/(?:lume\.svg|lume\.ico|manifest\.webmanifest)|\.github\/workflows\/checks\.yml|\.gitignore|\.gitattributes|README\.md|docs\/guide\.pt-BR\.md|docs\/screenshots\/(?:workspace|visual|assistant|figures|displays)\.png|LICENSE|SECURITY\.md|\.dockerignore|Dockerfile\.tex|package(?:-lock)?\.json|tsconfig\.json|index\.html|(?:Abrir|Parar) Lume\.cmd|(?:start|stop|shortcut)\.ps1)$/
const rules = [
  ['personal directory', /(?:[A-Z]:[\\/]+Users[\\/]+|\/(?:Users|home)\/)[^\s\\/]+[\\/]+/i],
  ['personal email', /[\w.+-]+@(?:gmail|outlook|hotmail|yahoo|protonmail)\.[a-z]+/i],
  ['private key', /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/],
  [
    'credentials',
    /(?:\bsk-(?:proj-|ant-)?[\w-]{20,}|\bgh[pousr]_[a-zA-Z0-9]{24,}|\bgithub_pat_[\w]{25,}|\bAKIA[A-Z0-9]{16}|\bAIza[\w-]{32,}|\bxox[baprs]-[\w-]{20,})/,
  ],
  [
    'embedded credential',
    /(?:api[_-]?key|password|secret|auth[_-]?token)\s*[:=]\s*["'][^'"\n]{10,}["']|https?:\/\/[^/\s:@]+:[^/\s]+@/i,
  ],
  ['private file', /\b(?:workspace\.local\.json|\.env)\s*=\s*["']\w{8,}/i],
]
const findings = []
for (const entry of entries) {
  const tab = entry.indexOf('\t'),
    name = entry.slice(tab + 1)
  const [mode, oid, stage] = entry.slice(0, tab).split(' ')
  if (
    !allow.test(name) ||
    /\/(?:\.|node_modules\/|build\/)|(?:^|\/)(?:secret|credential|token)s?\./i.test(name) ||
    !/^100(?:644|755)$/.test(mode) ||
    stage !== '0'
  ) {
    findings.push([name, 'unapproved file'])
    continue
  }
  const data = git('cat-file', 'blob', oid)
  if (data.length > 3500000) findings.push([name, 'large file'])
  if (/\.(png|ico)$/.test(name)) {
    if (
      name.endsWith('.png') &&
      (!data.subarray(1, 4).equals(Buffer.from('PNG')) || /eXIf|iTXt|zTXt/.test(data.toString('latin1')))
    )
      findings.push([name, 'review metadata'])
    continue
  }
  const text = data.toString()
  if (data.includes(0) || !Buffer.from(text).equals(data)) findings.push([name, 'non-text content'])
  for (const [reason, regex] of rules) if (regex.test(text)) findings.push([name, reason])
}
for (const [file, reason] of findings) console.error(file + ' • ' + reason)
console.log(entries.length + ' files checked, ' + findings.length + ' findings')
if (!entries.length || findings.length) process.exitCode = 1
