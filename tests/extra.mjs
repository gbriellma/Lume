import { testURL } from './environment.mjs'
import { scan, project, create, store, root, mutate } from '../server/files.mjs'
import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
const p = 'Teste API ' + randomUUID()
const post = async (task, body) => {
  const r = await fetch(testURL + '/api/' + task, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Lume': '1' },
    body: JSON.stringify({ p, ...body }),
  })
  const json = await r.json()
  if (!r.ok) throw Error(json.error)
  return json
}
try {
  create({ name: p, template: 'ieee' })
  const d = scan(project(p), true)
  console.log('IEEE', Object.keys(d.texts))
  const l = await post('lint', { text: 'Here is an example...\\footnote{test} \n\\section{Hello}\n' })
  console.log('Lint', l)
  const eps =
    '%!PS-Adobe-3.0 EPSF-3.0\n%%BoundingBox: 0 0 80 60\n0 0 moveto 80 60 lineto stroke\nshowpage\n%%EOF\n'
  mutate(p, { name: 'teste.eps', op: 'new', base64: Buffer.from(eps).toString('base64') })
  const converted = await post('eps', { name: 'teste.eps' })
  assert.ok(converted.base64.startsWith('iVBOR'))
  console.log('EPS OK')
  const result = await post('compile', { main: 'main.tex' })
  assert.ok(result.ok, result.log.slice(-1100))
  console.log('IEEE OK', result.duration)
  const headerless = await fetch(testURL + '/api/init', { method: 'POST' })
  assert.ok(!headerless.ok)
  const foreign = await fetch(testURL + '/api/init', {
    method: 'POST',
    headers: { Origin: 'https://example.org', 'X-Lume': '1' },
  })
  assert.equal(foreign.status, 403)
  console.log('Request checks OK')
  const fmt = await post('format', { text: '\\begin{document}\nHello world!\n\\end{document}' })
  console.log('Format', fmt)
  assert.ok(fmt.text.includes('Hello world!'))
} finally {
  if (path.dirname(project(p)) === root && p.startsWith('Teste API ')) {
    fs.rmSync(project(p), { recursive: true, force: true })
    fs.rmSync(store(p), { recursive: true, force: true })
  }
}
