import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { safe, project, scan, check, hash, store, mkdir } from './files.mjs'
export const env = {
  ...process.env,
  LC_ALL: 'C',
  LC_CTYPE: 'C',
  LANG: 'C',
  TEXLIVE_WINDOWS_TRY_EXTERNAL_PERL: '0',
  openin_any: 'p',
  openout_any: 'p',
  shell_escape: 'f',
}
for (const key of Object.keys(env)) if (/token|secret|api_key|password/i.test(key)) delete env[key]
export function run(bin, args, cwd, input, timeout = 120000, signal) {
  return new Promise((resolve, reject) => {
    const proc = spawn(bin, args, { cwd, env, windowsHide: true })
    const kill = () => {
      if (!proc.pid) return
      if (process.platform === 'win32')
        spawn('taskkill', ['/pid', String(proc.pid), '/t', '/f'], { windowsHide: true })
      else proc.kill('SIGKILL')
    }
    const timer = setTimeout(kill, timeout)
    signal?.addEventListener('abort', kill, { once: true })
    let out = '',
      err = ''
    proc.stdout.on('data', (b) => (out = (out + b).slice(-800000)))
    proc.stderr.on('data', (b) => (err = (err + b).slice(-100000)))
    proc.once('error', reject)
    proc.once('close', (code) => {
      clearTimeout(timer)
      signal?.removeEventListener('abort', kill)
      resolve({ ok: code === 0, out, err })
    })
    proc.stdin.on('error', () => {})
    proc.stdin.end(input || '')
  })
}
export function paths(p, main, preview = false) {
  const base = project(p)
  check(/\.tex$/i.test(main) && fs.statSync(safe(base, main)).isFile(), 'Selecione um arquivo .tex')
  const cache = mkdir(path.join(store(p), hash(main).slice(0, 12) + (preview ? '-preview' : '')))
  const dir = path.join(cache, 'src'),
    cwd = path.dirname(safe(dir, main))
  const file = path.basename(main)
  check(/^[\p{L}\p{N}_][\p{L}\p{N}_ .()-]*\.tex$/iu.test(file), 'Nome do arquivo principal incompatível')
  const output = path.join(cwd, '__lume', file.slice(0, -4))
  return {
    dir,
    cwd,
    base,
    cache,
    file,
    output,
    pdf: path.join(cache, 'latest.pdf'),
    prev: path.join(cache, 'previous.pdf'),
  }
}
let queue = Promise.resolve()
const jobs = new Map()
export const cancel = (p) => jobs.get(p)?.abort()
export async function compile({
  p,
  main,
  engine = 'pdfLaTeX',
  quick = false,
  clean = false,
  preview = null,
  docker = false,
}) {
  const ctrl = new AbortController()
  check(!jobs.has(p), 'Compilação em andamento')
  jobs.set(p, ctrl)
  const next = queue
    .then(async () => {
      const t = Date.now()
      check(!ctrl.signal.aborted, 'Cancelado')
      const { cache, dir, cwd, base, file, output, pdf, prev } = paths(p, main, !!preview)
      if ((clean || preview) && fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true })
      mkdir(dir)
      const snapshot = scan(base).files
      const names = new Set(snapshot.map((f) => f.name))
      const manifest = path.join(cache, 'sources.json')
      const old = fs.existsSync(manifest) ? JSON.parse(fs.readFileSync(manifest)) : []
      for (const s of old) if (!names.has(s.name)) fs.rmSync(safe(dir, s.name), { force: true })
      const previous = new Map(old.map((f) => [f.name, f]))
      for (const f of snapshot) {
        const dst = safe(dir, f.name),
          last = previous.get(f.name)
        if (!fs.existsSync(dst) || last?.mtimeMs !== f.mtimeMs || last?.size !== f.size) {
          mkdir(path.dirname(dst))
          fs.copyFileSync(safe(base, f.name), dst)
        }
      }
      if (preview)
        for (const [n, s] of Object.entries(preview)) {
          check(
            (names.has(n) || /\.(tex|bib|md|txt|csv)$/i.test(n)) &&
              typeof s === 'string' &&
              s.length < 6e6 &&
              /\.(tex|sty|bib|txt|md|csv|tikz|cls)$/i.test(n),
            'Arquivo incompatível com o teste',
          )
          mkdir(path.dirname(safe(dir, n)))
          fs.writeFileSync(safe(dir, n), s)
        }
      fs.writeFileSync(manifest, JSON.stringify(snapshot))
      const flags = { pdfLaTeX: '-pdf', XeLaTeX: '-xelatex', LuaLaTeX: '-lualatex' }
      check(Object.hasOwn(flags, engine) || engine === 'Tectonic')
      const opts = [
        '-no-shell-escape',
        '-interaction=nonstopmode',
        '-halt-on-error',
        '-file-line-error',
        '-synctex=1',
        '-output-directory=__lume',
        file,
      ]
      mkdir(path.join(cwd, '__lume'))
      const cmd =
        engine === 'Tectonic'
          ? ['tectonic', ['--untrusted', '--only-cached', '--synctex', '--outdir', '__lume', file]]
          : quick
            ? [engine.toLowerCase(), opts]
            : ['latexmk', ['-norc', flags[engine], ...opts]]
      let r
      if (docker) {
        check(engine !== 'Tectonic', 'Tectonic não incluído na imagem Docker')
        const container = 'lume-' + hash(cache).slice(0, 16)
        const args = [
          'run',
          '--pull=never',
          '--rm',
          '--name',
          container,
          '--network=none',
          '--user=65534:65534',
          '--read-only',
          '--cap-drop=ALL',
          '--security-opt=no-new-privileges',
          '--pids-limit=128',
          '--cpus=2',
          '--memory=2g',
          '--tmpfs',
          '/tmp:rw,noexec,nosuid,size=512m',
          '-e',
          'HOME=/tmp',
          '-e',
          'openin_any=p',
          '-e',
          'openout_any=p',
          '-e',
          'shell_escape=f',
          '-v',
          dir + ':/workspace:rw',
          '-w',
          '/workspace/' + path.relative(dir, cwd).replaceAll('\\', '/'),
          'lume-tex:local',
          cmd[0],
          ...cmd[1],
        ]
        r = await run('docker', args, cache, null, 180000, ctrl.signal)
        if (!r.ok && (!r.err || ctrl.signal.aborted))
          await run('docker', ['rm', '-f', container], cache, null, 10000).catch(() => {})
      } else r = await run(...cmd, cwd, null, 180000, ctrl.signal)
      const ok = r.ok && !ctrl.signal.aborted && fs.existsSync(output + '.pdf')
      if (ok) {
        if (fs.existsSync(pdf)) fs.copyFileSync(pdf, prev)
        fs.copyFileSync(output + '.pdf', pdf)
      }
      const result = {
        ok,
        engine,
        main,
        time: Date.now(),
        duration: Date.now() - t,
        cancelled: ctrl.signal.aborted,
        log: (r.out + '\n' + r.err).slice(-80000),
      }
      if (preview) return result
      const history = builds(p)
      fs.writeFileSync(path.join(store(p), 'builds.json'), JSON.stringify([result, ...history.slice(0, 19)]))
      return result
    })
    .finally(() => jobs.delete(p))
  queue = next.catch(() => {})
  return next
}
export function builds(p) {
  const f = path.join(store(p), 'builds.json')
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : []
}
export async function sync({ p, main, name, line, page, x, y }) {
  const { cwd, dir, output } = paths(p, main)
  const pdf = path.relative(cwd, output + '.pdf').replaceAll('\\', '/')
  const input = line ? path.relative(cwd, safe(dir, name)).replaceAll('\\', '/') : ''
  const { out } = await run(
    'synctex',
    line
      ? ['view', '-i', Number(line) + ':0:' + input, '-o', pdf]
      : ['edit', '-o', [Number(page), Number(x), Number(y), pdf].join(':')],
    cwd,
  )
  const a = Object.fromEntries([...out.matchAll(/^(\w+):(.+)$/gm)].reverse().map((m) => [m[1], m[2].trim()]))
  check(a.Page || a.Input, 'Posição sem correspondência SyncTeX')
  return line
    ? { page: +a.Page, x: +a.x, y: +a.y }
    : { name: path.relative(dir, path.resolve(cwd, a.Input)).replaceAll('\\', '/'), line: +a.Line }
}
