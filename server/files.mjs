import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash, randomUUID } from 'node:crypto'
import { unzipSync, zipSync } from 'fflate'
export const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const data = path.join(app, '.latex-environment')
const configPath = path.join(data, 'workspace.local.json')
const local = fs.existsSync(configPath)
  ? JSON.parse(fs.readFileSync(configPath, 'utf8').replace(/^\uFEFF/, ''))
  : {}
export const root = path.resolve(app, process.env.LUME_PROJECTS || local.projects || 'projects')
export const templates = path.resolve(app, process.env.LUME_TEMPLATES || local.templates || 'templates')
if (root === app || root === path.parse(root).root)
  throw Error('Escolha uma pasta exclusiva para os projetos')
fs.mkdirSync(root, { recursive: true })
export const sample = 'Análise espectral'
export const hash = (x) => createHash('sha256').update(x).digest('hex')
export const mkdir = (x) => (fs.mkdirSync(x, { recursive: true }), x)
export function check(ok, msg = 'Operação inválida') {
  if (!ok) throw new Error(msg)
}
export const source =
  /\.(tex|sty|cls|bib|bbl|bst|md|txt|csv|tsv|dat|json|ya?ml|py|m|cpp|c|h|r|tikz|pgf|def|cfg|clo|ltx|ins|dtx|bbx|cbx|lbx|svg|xml|ipynb|dot|mmd|js|ts)$/i
export const allowed = (x) =>
  source.test(x) || /\.(png|jpe?g|webp|bmp|tiff?|gif|eps|pdf|otf|ttf|woff2?|xlsx)$/i.test(x)
export function safe(base, name) {
  check(typeof name === 'string' && name.length > 0 && name.length < 500)
  let target = base
  for (const part of name.split('/')) {
    check(
      part &&
        !/^(\.|(?:con|prn|aux|nul|com\d|lpt\d)(?:\.|$)|(?:build|node_modules|__lume|__macosx)$)|[ .]$|[\\:*?"<>|\x00-\x1f]/i.test(
          part,
        ),
      'Nome ou caminho inválido',
    )
    target = path.join(target, part)
    if (fs.existsSync(target)) check(!fs.lstatSync(target).isSymbolicLink(), 'Link não aceito')
  }
  return target
}
export function project(name) {
  check(
    typeof name === 'string' && !name.includes('/') && !/^(tools|templates|lume)$/i.test(name),
    'Projeto inválido',
  )
  const dir = safe(root, name)
  check(
    path.relative(dir, app).startsWith('..') || path.relative(dir, app) === path.resolve(app),
    'Projeto inválido',
  )
  return dir
}
export const store = (p) => mkdir(path.join(data, hash(project(p)).slice(0, 16)))
export const projects = () =>
  fs
    .readdirSync(root, { withFileTypes: true })
    .filter((e) => {
      try {
        return e.isDirectory() && project(e.name)
      } catch {
        return false
      }
    })
    .map((e) => e.name)
export function scan(folder, load = false) {
  const files = [],
    dirs = [],
    texts = {},
    versions = {}
  let total = 0
  function walk(prefix) {
    const entries = fs.readdirSync(prefix ? safe(folder, prefix) : folder, { withFileTypes: true })
    for (const entry of entries) {
      const f = prefix ? prefix + '/' + entry.name : entry.name
      let fp
      try {
        fp = safe(folder, f)
      } catch {
        continue
      }
      if (entry.isDirectory()) {
        dirs.push(f)
        walk(f)
      } else if (entry.isFile() && allowed(f)) {
        const { size, mtimeMs } = fs.statSync(fp)
        files.push({ name: f, size, mtimeMs })
        if (load && source.test(f) && size <= 5e6 && total < 40e6) {
          const bytes = fs.readFileSync(fp),
            s = bytes.toString()
          if (Buffer.from(s).equals(bytes)) {
            texts[f] = s
            versions[f] = hash(bytes)
            total += size
          }
        }
      }
    }
  }
  walk('')
  return { files, dirs, texts, versions }
}
export function seed() {
  mkdir(data)
  const flag = path.join(data, 'seeded-' + hash(root).slice(0, 16))
  if (!fs.existsSync(project(sample)) && !fs.existsSync(flag)) {
    const from = path.join(app, 'templates', 'example')
    for (const { name } of scan(from).files) {
      const dest = safe(project(sample), name)
      mkdir(path.dirname(dest))
      fs.copyFileSync(safe(from, name), dest, fs.constants.COPYFILE_EXCL)
    }
    fs.writeFileSync(flag, '1')
  }
}
export function archive(base, kind) {
  const parts = Object.create(null)
  let count = 0
  for (const { name, size } of scan(base).files) {
    if (
      (kind === 'images' && !/\.(png|jpe?g|webp|bmp|tiff?|gif|svg|eps|pdf)$/i.test(name)) ||
      (kind === 'bib' && !name.endsWith('.bib'))
    )
      continue
    check((count += size) < 350e6, 'Projeto excede 350 MB')
    parts[name] = new Uint8Array(fs.readFileSync(safe(base, name)))
  }
  return Buffer.from(zipSync(parts, { level: 1 }))
}
export function create({ name, template, copy, zip }) {
  const dest = project(name)
  check(!fs.existsSync(dest), 'Esta pasta já existe')
  const stage = mkdir(path.join(data, randomUUID()))
  try {
    if (zip) {
      let size = 0,
        n = 0,
        skip = []
      const entries = unzipSync(Buffer.from(zip, 'base64'), {
        filter: (e) => {
          try {
            safe(stage, e.name)
          } catch {
            skip.push(e.name)
            return false
          }
          if (!allowed(e.name)) {
            skip.push(e.name)
            return false
          }
          check(++n <= 5000 && (size += e.originalSize) <= 250e6 && e.originalSize < 60e6, 'ZIP muito grande')
          return true
        },
      })
      check(Object.keys(entries).length, 'Nenhum arquivo compatível')
      for (const [f, buf] of Object.entries(entries)) {
        const dst = safe(stage, f)
        mkdir(path.dirname(dst))
        fs.writeFileSync(dst, buf, { flag: 'wx' })
      }
      fs.renameSync(stage, dest)
      return { skip }
    }
    if (copy || template) {
      const base = copy ? project(copy) : safe(templates, template)
      for (const { name } of scan(base).files) {
        const t = safe(stage, name)
        mkdir(path.dirname(t))
        fs.copyFileSync(safe(base, name), t)
      }
    } else
      fs.writeFileSync(
        path.join(stage, 'main.tex'),
        '\\documentclass{article}\n\\usepackage{graphicx,amsmath,booktabs}\n\\begin{document}\n\n\\section{Introdução}\n\n\\end{document}\n',
      )
    fs.renameSync(stage, dest)
    return {}
  } finally {
    if (fs.existsSync(stage)) fs.rmSync(stage, { recursive: true })
  }
}
export function checkpoint(p, title, entries) {
  const dir = mkdir(path.join(store(p), 'history'))
  const record = {
    id: Date.now() + '-' + randomUUID(),
    time: Date.now(),
    title,
    entries: entries || scan(project(p), true).texts,
  }
  fs.writeFileSync(path.join(dir, record.id + '.json'), JSON.stringify(record))
  return record.id
}
export function history(p, id) {
  const dir = mkdir(path.join(store(p), 'history'))
  if (id) return JSON.parse(fs.readFileSync(safe(dir, id + '.json'), 'utf8'))
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .reverse()
    .slice(0, 100)
    .map((f) => {
      const { id, time, title, entries } = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))
      return { id, time, title, names: Object.keys(entries) }
    })
}
export function save(p, changes, title) {
  const base = project(p),
    before = {},
    versions = {},
    planned = []
  check(changes.length > 0 && changes.length <= 500)
  for (const { name, text, version } of changes) {
    const file = safe(base, name)
    check(source.test(name) && typeof text === 'string' && text.length <= 6e6, 'Tipo ou tamanho inválido')
    const prev = fs.existsSync(file) ? fs.readFileSync(file) : null
    check(
      prev ? hash(prev) === version : version === null,
      'Conflito em ' + name + ' • O arquivo mudou no disco. Exporte suas edições antes de recarregar.',
    )
    if (prev) before[name] = prev.toString()
    versions[name] = hash(text)
    planned.push({ file, text })
  }
  if (Object.keys(before).length) checkpoint(p, title || changes[0].name, before)
  for (const { file, text } of planned) {
    mkdir(path.dirname(file))
    const tmp = file + '.' + randomUUID() + '.tmp'
    fs.writeFileSync(tmp, text, { flag: 'wx' })
    fs.renameSync(tmp, file)
  }
  return { versions }
}
export function mutate(p, { op, name, to, base64, expected }) {
  const dir = project(p),
    file = safe(dir, name)
  if (op === 'trash') {
    if (expected !== undefined)
      check(hash(fs.readFileSync(file)) === expected, 'Arquivo modificado externamente. Exclusão cancelada.')
    const dest = mkdir(path.join(store(p), 'trash', randomUUID()))
    fs.writeFileSync(path.join(dest, 'origin.json'), JSON.stringify({ name, time: Date.now() }))
    fs.renameSync(file, path.join(dest, 'item'))
  } else if (op === 'restore') {
    check(/^[a-f0-9-]{36}$/.test(to) && !fs.existsSync(file))
    const dest = path.join(store(p), 'trash', to)
    check(JSON.parse(fs.readFileSync(path.join(dest, 'origin.json'))).name === name)
    mkdir(path.dirname(file))
    fs.renameSync(path.join(dest, 'item'), file)
  } else if (op === 'rename') {
    const dest = safe(dir, to)
    check(!fs.existsSync(dest) && (fs.statSync(file).isDirectory() || allowed(to)))
    mkdir(path.dirname(dest))
    fs.renameSync(file, dest)
  } else {
    check(!fs.existsSync(file), 'Arquivo já existe')
    if (op === 'folder') mkdir(file)
    else {
      check(allowed(name), 'Extensão não permitida')
      mkdir(path.dirname(file))
      fs.writeFileSync(file, Buffer.from(base64 || '', 'base64'), { flag: 'wx' })
    }
  }
  return {}
}
export function trash(p) {
  const dir = mkdir(path.join(store(p), 'trash'))
  return fs
    .readdirSync(dir)
    .filter((d) => fs.existsSync(path.join(dir, d, 'item')))
    .map((d) => ({ to: d, ...JSON.parse(fs.readFileSync(path.join(dir, d, 'origin.json'))) }))
}
