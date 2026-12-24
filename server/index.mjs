import express from 'express'
import fs from 'node:fs'
import path from 'node:path'
import { app, data, seed } from './files.mjs'
import { run } from './compiler.mjs'
import { shape } from './ai.mjs'
import { configureAccess } from './http/access.mjs'
import { registerApi } from './http/api.mjs'

const web = express(),
  port = Number(process.env.LUME_PORT || 4377)
seed()
fs.writeFileSync(path.join(data, 'schema.json'), JSON.stringify(shape))
const auth = run('codex', ['login', 'status'], app)
  .then((r) => /using ChatGPT/i.test(r.out + r.err))
  .catch(() => false)
configureAccess(web, port)
web.use(express.static(path.join(app, 'dist')))
registerApi(web, auth)
web.use((err, req, res, next) => res.status(400).json({ error: err.message }))
web.listen(port, '127.0.0.1', () => console.log('Lume http://127.0.0.1:' + port))
