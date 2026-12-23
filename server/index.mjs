import express from 'express'
import fs from 'node:fs'
import path from 'node:path'
import {
  app,
  root,
  templates,
  data,
  scan,
  safe,
  store,
  projects,
  seed,
  check,
  project,
  allowed,
  create,
  mutate,
  save,
  checkpoint,
  history,
  trash,
  archive,
} from './files.mjs'
import { compile, paths, builds, sync, cancel, run } from './compiler.mjs'
import { ask, shape } from './ai.mjs'
const web = express(),
  port = Number(process.env.LUME_PORT || 4377)
seed()
fs.writeFileSync(path.join(data, 'schema.json'), JSON.stringify(shape))
const auth = run('codex', ['login', 'status'], app)
  .then((r) => /using ChatGPT/i.test(r.out + r.err))
  .catch(() => false)
web.disable('x-powered-by')
web.use((req, res, next) => {
  const host = req.headers.host
  if (
    !['127.0.0.1:' + port, 'localhost:' + port].includes(host) ||
    (req.headers.origin && req.headers.origin !== 'http://' + host) ||
    (req.headers['sec-fetch-site'] === 'cross-site' && req.path.startsWith('/api'))
  )
    return res.sendStatus(403)
  res
    .set('X-Content-Type-Options', 'nosniff')
    .set('Cross-Origin-Resource-Policy', 'same-origin')
    .set('Referrer-Policy', 'no-referrer')
  if (req.path.startsWith('/api'))
    res.set('Cache-Control', 'no-store').set('Content-Security-Policy', "default-src 'none'; sandbox")
  else
    res.set(
      'Content-Security-Policy',
      "default-src 'self'; font-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; worker-src 'self' blob:; script-src 'self' 'wasm-unsafe-eval'; frame-ancestors 'none'; object-src 'none'",
    )
  next()
})
web.use(express.static(path.join(app, process.env.LUME_PREVIEW === '1' ? 'work/qa-dist' : 'dist')))
web.get('/api/:task', async (req, res) => {
  const { p, name, main, prev, kind } = req.query,
    base = project(p)
  if (req.params.task === 'zip') return res.attachment(p + '.zip').send(archive(base, kind))
  if (req.params.task === 'pdf') {
    const f = paths(p, main, req.query.trial === '1')[prev ? 'prev' : 'pdf']
    if (!fs.existsSync(f)) return res.sendStatus(404)
    res.removeHeader('Content-Security-Policy')
    return res.type('pdf').sendFile(f, { dotfiles: 'allow' })
  }
  check(req.params.task === 'file' && allowed(name))
  if (!/\.(png|jpe?g|webp|bmp|gif|svg|pdf|tiff?)$/i.test(name)) res.attachment(path.basename(name))
  if (/\.pdf$/i.test(name)) res.removeHeader('Content-Security-Policy')
  res.sendFile(safe(base, name))
})
web.post('/api/:task', express.json({ limit: '95mb' }), async (req, res) => {
  check(req.headers['x-lume'] === '1')
  const b = req.body,
    { p, name, main } = b
  const task = req.params.task
  if (task === 'init')
    return res.json({
      projects: projects(),
      workspace: root,
      mcp: path.join(app, 'server', 'mcp.mjs'),
      codex: await auth,
      templates: fs
        .readdirSync(templates, { withFileTypes: true })
        .filter((f) => f.isDirectory())
        .map((f) => f.name),
    })
  if (task === 'create') return res.json(create(b))
  const base = project(p)
  check(fs.existsSync(base))
  const operations = {
    open: () => scan(base, true),
    save: () => save(p, b.changes, b.title),
    file: () => mutate(p, b),
    history: () => history(p, b.id),
    trash: () => trash(p),
    checkpoint: () => ({ id: checkpoint(p, b.title) }),
    compile: () => compile(b),
    cancel: () => {
      cancel(p)
      return {}
    },
    sync: () => sync(b),
    builds: () => builds(p),
    status: () => {
      const { pdf, prev } = paths(p, main)
      return { pdf: fs.existsSync(pdf) ? fs.statSync(pdf).mtimeMs : 0, prev: fs.existsSync(prev) }
    },
    lint: async () => {
      check(typeof b.text === 'string' && b.text.length <= 5e6)
      const r = await run('chktex', ['-q', '-I0', '-f%l:%c:%n:%m\n'], store(p), b.text, 25000)
      check(r.ok || r.out.trim(), r.err || 'ChkTeX')
      return { lines: r.out.split(/\r?\n/).filter(Boolean) }
    },
    eps: async () => {
      check(/\.eps$/i.test(name))
      const tmp = fs.mkdtempSync(path.join(store(p), 'eps-'))
      try {
        fs.copyFileSync(safe(base, name), path.join(tmp, 'image.eps'))
        const r = await run(
          'rungs',
          [
            '-dSAFER',
            '-dBATCH',
            '-dNOPAUSE',
            '-dEPSCrop',
            '-dMaxBitmap=64000000',
            '-r150',
            '-sDEVICE=pngalpha',
            '-sOutputFile=image.png',
            'image.eps',
          ],
          tmp,
          null,
          25000,
        )
        check(r.ok && fs.existsSync(path.join(tmp, 'image.png')), r.err || 'Ghostscript')
        return { base64: fs.readFileSync(path.join(tmp, 'image.png')).toString('base64') }
      } finally {
        fs.rmSync(tmp, { recursive: true, force: true })
      }
    },
    format: async () => {
      const r = await run('latexindent', ['-n', '-g=indent.log', '-'], store(p), b.text, 30000)
      check(r.ok && r.out.trim(), r.err || 'latexindent falhou')
      return { text: r.out }
    },
    ai: async () => {
      const ctrl = new AbortController()
      res.on('close', () => {
        if (!res.writableEnded) ctrl.abort()
      })
      const image = b.image ? safe(base, b.image) : undefined
      check(!image || /\.(png|jpe?g|webp)$/i.test(image))
      return ask({ ...b, image }, ctrl.signal)
    },
    search: async () => {
      const url =
        'https://api.crossref.org/works' +
        (b.doi
          ? '/' + encodeURIComponent(b.doi.replace(/^https?:\/\/doi.org\//, ''))
          : '?rows=10&query.bibliographic=' + encodeURIComponent(b.q))
      const r = await fetch(url, { signal: AbortSignal.timeout(20000) })
      check(r.ok, 'Crossref • ' + r.status)
      const { message } = await r.json()
      return b.doi ? [message] : message.items
    },
  }
  check(Object.hasOwn(operations, task))
  res.json(await operations[task]())
})
web.use((err, req, res, next) => res.status(400).json({ error: err.message }))
web.listen(port, '127.0.0.1', () => console.log('Lume http://127.0.0.1:' + port))
