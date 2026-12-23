import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { root, store, project, sample, scan, create } from '../server/files.mjs'
const exe =
  process.env.LOCALAPPDATA +
  '/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-win64/chrome-headless-shell.exe'
const b = await chromium.launch(fs.existsSync(exe) ? { executablePath: exe } : {})
const page = await b.newPage({ viewport: { width: 1390, height: 850 } })
const faults = []
page.on('pageerror', (e) => {
  faults.push(e.message)
  console.error('Error', e.message, e.stack?.slice(0, 200))
})
page.on('console', (m) => {
  if (m.type() === 'error') console.error(m.text().slice(0, 200))
})
page.on('response', (r) => {
  if (r.status() >= 400) console.log(r.url(), r.status())
})
const p = 'Teste GUI ' + randomUUID()
const click = (s) => page.locator(s).first().click({ timeout: 10000 })
const title = (s) => click('[title="' + s + '"]')
const key = (k) => page.keyboard.press(k)
const text = async (s) => page.getByText(s, { exact: true }).first().click({ timeout: 12000 })
const snap = (n) => page.screenshot({ path: 'work/' + n + '.png' })
const wait = (ms) => page.waitForTimeout(ms)
try {
  await page.goto(process.env.LUME_TEST_URL || 'http://127.0.0.1:4377/', {
    waitUntil: 'domcontentloaded',
    timeout: 90000,
  })
  await page.locator('.sheet canvas').first().waitFor({ timeout: 60000 })
  await title('Próxima')
  await wait(250)
  await title('Anterior')
  await title('Miniaturas')
  await wait(300)
  await title('Miniaturas')
  await text('espectro.png')
  await page.locator('.picStatus').filter({ hasText: /×/ }).waitFor()
  await text('Editar')
  await wait(500)
  await snap('image')
  await click('.tab button[title="main.tex"]')
  await text('Visual')
  await wait(300)
  await snap('visual')
  await text('Código')
  await title('Equação')
  await snap('math')
  await key('Escape')
  await title('Tabela')
  await snap('table')
  await key('Escape')
  await title('Citar')
  await snap('bib')
  await key('Escape')
  await title('Assistente IA')
  await snap('ai')
  await title('Provedor e memória')
  await snap('provider')
  await title('Close')
  await title('Preferências')
  await text('Escuro')
  await key('Escape')
  await snap('dark')
  await key('Control+k')
  await snap('cmd')
  await key('Escape')
  await click('.projectName')
  await snap('projects')
  await text('Duplicar')
  await page.locator('.modal input').first().fill(p)
  await text('Criar projeto')
  await page.waitForFunction((p) => document.title.includes(p), p, { timeout: 60000 })
  await page.locator('.cm-content').first().waitFor()
  await click('.cm-content')
  await key('Control+Home')
  await page.keyboard.insertText('% Lume teste\n')
  await key('Control+s')
  await wait(1700)
  assert.ok(scan(project(p), true).texts['main.tex'].startsWith('% Lume teste'))
  await title('Histórico')
  await page.locator('.modal .card').first().click()
  await text('Aplicar ao arquivo')
  await wait(1300)
  assert.ok(!scan(project(p), true).texts['main.tex'].startsWith('% Lume teste'))
  await key('Control+Enter')
  await page.locator('.sheet canvas').first().waitFor({ timeout: 180000 })
  const originalAuthor = scan(project(p), true).texts['main.tex'].match(/\\author\{([^}]+)\}/)[1]
  await page.route('**/api/ai', (route) =>
    route.fulfill({
      json: {
        answer: 'Teste local',
        edits: [{ name: 'main.tex', before: originalAuthor, after: 'Teste UI', reason: 'Teste' }],
      },
    }),
  )
  await title('Assistente IA')
  if (await page.locator('.provider').isVisible()) await title('Provedor e memória')
  await page.locator('.assistant textarea').last().fill('Teste')
  await title('Enviar')
  await text('Testar no PDF')
  await page.locator('.proof .col:nth-child(2) canvas').first().waitFor({ timeout: 180000 })
  assert.ok(!scan(project(p), true).texts['main.tex'].includes('Teste UI'))
  await snap('proof')
  await text('Destacar diferenças')
  await page.locator('.pdfCompare canvas').waitFor({ state: 'visible', timeout: 15000 })
  await page
    .locator('.pdfCompare small')
    .filter({ hasText: 'Diferenças visuais' })
    .waitFor({ timeout: 12000 })
  await snap('comparison')
  await page.locator('.pdfCompare select').selectOption('after')
  await page.locator('.pdfCompare canvas').waitFor({ state: 'visible' })
  await page.locator('.pdfCompare [title="Próxima"]').click()
  await page.locator('.pdfCompare canvas').waitFor({ state: 'visible' })
  await click('.modal header .btn')
  await text('Aceitar')
  await wait(1600)
  assert.ok(scan(project(p), true).texts['main.tex'].includes('Teste UI'))
  await text('Desfazer edição da IA')
  await wait(1600)
  assert.ok(!scan(project(p), true).texts['main.tex'].includes('Teste UI'))
  await title('Close')
  await page.setViewportSize({ width: 390, height: 844 })
  await wait(400)
  await title('ai')
  await title('Close')
  await wait(250)
  await snap('mobile2')
  assert.ok(await page.locator('.cm-content').isVisible())
  assert.deepEqual(faults, [])
  console.log(
    'PASS • PDF, images, visual mode, generators, theme, copies, save, rollback, AI diff with test fixture, compile, mobile',
  )
} catch (e) {
  await snap('failure')
  console.error(e)
  process.exitCode = 1
} finally {
  await b.close()
  if (path.dirname(project(p)) === root && p.startsWith('Teste GUI ')) {
    fs.rmSync(project(p), { recursive: true, force: true })
    fs.rmSync(store(p), { recursive: true, force: true })
  }
}
