import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import {
  app,
  root,
  project,
  safe,
  scan,
  create,
  save,
  mutate,
  history,
  archive,
  trash,
  store,
  hash,
} from '../server/files.mjs'
import { compile, sync } from '../server/compiler.mjs'
test('path boundaries', () => {
  for (const value of ['..', 'Lume', 'templates', 'tools', 'C:', 'x/y', '..\\x', '.git', 'con', 'a.'])
    assert.throws(() => project(value))
  for (const file of [
    '../main.tex',
    'x/../../.env',
    'C:/a',
    'x/.vscode/tasks.json',
    'A:NUL',
    'x\\m',
    'file.tex:other',
    'a/build/old.tex',
  ])
    assert.throws(() => safe(root, file))
})
test('versioned writes, conflicts, recycle bin, import and compilation', { timeout: 240000 }, async (t) => {
  const p = 'Teste Lume ' + randomUUID(),
    copy = p + ' clone'
  const base = project(p)
  for (const name of [p, copy])
    t.after(() => {
      const f = project(name)
      if (path.dirname(f) === root && name.startsWith('Teste Lume ') && name.includes(p)) {
        fs.rmSync(f, { recursive: true, force: true })
        fs.rmSync(store(name), { recursive: true, force: true })
      }
    })
  create({ name: p })
  const d = scan(base, true)
  const old = d.texts['main.tex']
  const ch = {
    name: 'main.tex',
    version: d.versions['main.tex'],
    text: old.replace('Introdução', 'Teste').replace('\\end{document}', 'Hello world!\n\\end{document}'),
  }
  save(p, [ch])
  assert.throws(() => save(p, [{ ...ch, text: 'oops' }]), /Conflito/)
  assert.equal(history(p, history(p)[0].id).entries['main.tex'], old)
  mutate(p, { op: 'new', name: 'pasta/teste.tex', base64: Buffer.from('Oi').toString('base64') })
  mutate(p, { op: 'trash', name: 'pasta' })
  const first = trash(p)[0]
  mutate(p, { op: 'restore', ...first })
  assert.equal(scan(base, true).texts['pasta/teste.tex'], 'Oi')
  create({ name: copy, zip: archive(base).toString('base64') })
  assert.deepEqual(scan(project(copy), true).texts, scan(base, true).texts)
  const opts = { p, main: 'main.tex' }
  const r = await compile(opts)
  assert.equal(r.ok, true, r.log.slice(-1000))
  const loc = await sync({ ...opts, name: opts.main, line: 7 })
  assert.equal(loc.page, 1)
  assert.equal((await sync({ ...opts, ...loc })).name, opts.main)
  const fail = await compile({ ...opts, engine: 'XeLaTeX', quick: true })
  assert.equal(fail.ok, true, fail.log.slice(-500))
  const lua = await compile({ ...opts, engine: 'LuaLaTeX', quick: true })
  assert.equal(lua.ok, true, lua.log.slice(-500))
  assert.equal(scan(base, true).texts[opts.main], ch.text)
})
