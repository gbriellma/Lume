import express from 'express'
import fs from 'node:fs'
import path from 'node:path'
import {
  app,
  root,
  templates,
  scan,
  safe,
  projects,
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
} from '../files.mjs'
import { compile, paths, builds, sync, cancel } from '../compiler.mjs'
import { ask } from '../ai.mjs'
import { documentTools } from '../tools.mjs'

export function registerApi(web, auth) {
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
      { p, main } = b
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
      ...documentTools(base, b),
      ai: async () => {
        const ctrl = new AbortController()
        res.on('close', () => {
          if (!res.writableEnded) ctrl.abort()
        })
        const image = b.image ? safe(base, b.image) : undefined
        check(!image || /\.(png|jpe?g|webp)$/i.test(image))
        return ask({ ...b, image }, ctrl.signal)
      },
    }
    check(Object.hasOwn(operations, task))
    res.json(await operations[task]())
  })
}
