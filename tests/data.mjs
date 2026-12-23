import { chromium } from 'playwright'
import { project, create, mutate, scan, root, store } from '../server/files.mjs'
import { paths } from '../server/compiler.mjs'
import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
const p = 'Teste Dados ' + randomUUID()
const exe =
  process.env.LOCALAPPDATA +
  '/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-win64/chrome-headless-shell.exe'
const b = await chromium.launch(fs.existsSync(exe) ? { executablePath: exe } : {})
const page = await b.newPage()
const data = 'x,y\n0,1\n1,2\n2,3\n'
try {
  create({ name: p })
  mutate(p, { op: 'new', name: 'resultado.csv', base64: Buffer.from(data).toString('base64') })
  await page.addInitScript((n) => localStorage.setItem('lume.project', JSON.stringify(n)), p)
  page.on('pageerror', (e) => console.error(e.message))
  page.on('dialog', (d) => d.accept())
  await page.goto('http://127.0.0.1:4377/', { waitUntil: 'domcontentloaded', timeout: 90000 })
  await page.locator('.cm-content').waitFor()
  for (const choice of ['Tabela', 'Variável', 'Gráfico']) {
    await page.locator('.node[title="resultado.csv"]').click()
    await page.getByText('Dados', { exact: true }).click()
    await page.locator('.modal').getByText(choice, { exact: true }).click()
    await page.locator('.modal .primary').click()
    await page.waitForTimeout(1300)
  }
  await page.keyboard.press('Control+s')
  await page.waitForTimeout(800)
  const s = scan(project(p), true).texts['main.tex']
  console.log(s)
  assert.ok(
    s.includes('\\pgfplotstabletypeset') && s.includes('\\pgfplotstablegetelem') && s.includes('\\addplot'),
  )
  const run = async () => {
    const r = await fetch('http://127.0.0.1:4377/api/compile', {
      method: 'POST',
      headers: { 'X-Lume': '1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ p, main: 'main.tex' }),
    })
    const res = await r.json()
    assert.ok(res.ok, res.log?.slice(-1500) || res.error)
    const { pdf } = paths(p, 'main.tex')
    const doc = await page.evaluate(async (p) => {
      const r = await fetch('/api/pdf?' + new URLSearchParams({ p, main: 'main.tex' }))
      return r.ok
    }, p)
    assert.ok(doc)
    return pdf
  }
  await run()
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.locator('.textLayer span').first().waitFor()
  console.log((await page.locator('.textLayer').first().textContent()).slice(0, 300))
  fs.writeFileSync(path.join(project(p), 'resultado.csv'), data.replace('0,1', '0,7.125'))
  await run()
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.locator('.textLayer span').first().waitFor()
  const content = await page.locator('.textLayer').first().textContent()
  console.log(content.slice(0, 300))
  assert.ok(content.includes('7.125'))
  assert.equal(scan(project(p), true).texts['main.tex'], s)
  console.log('PASS • data refreshed from CSV')
} finally {
  await b.close()
  if (path.dirname(project(p)) === root && p.startsWith('Teste Dados ')) {
    fs.rmSync(project(p), { recursive: true, force: true })
    fs.rmSync(store(p), { recursive: true, force: true })
  }
}
