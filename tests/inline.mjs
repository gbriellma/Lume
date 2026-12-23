import { chromium } from 'playwright'
import { create, project, store, root, scan } from '../server/files.mjs'
import { proposals } from '../server/suggestions.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import path from 'node:path'
const p = 'Teste Revisao ' + randomUUID()
const exe =
  process.env.LOCALAPPDATA +
  '/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-win64/chrome-headless-shell.exe'
const browser = await chromium.launch(fs.existsSync(exe) ? { executablePath: exe } : {})
const page = await browser.newPage({ viewport: { width: 1390, height: 880 } })
const errors = []
page.on('pageerror', (e) => {
  errors.push(e.message)
  console.error(e.message)
})
page.setDefaultTimeout(7000)
const title = (s) =>
  page
    .locator('[title="' + s + '"]')
    .first()
    .click()
const text = (s) => page.getByText(s, { exact: true }).first().click()
const key = (s) => page.keyboard.press(s)
const source = () => scan(project(p), true).texts['main.tex']
try {
  create({ name: p })
  const input =
    '\\documentclass{article}\n\\begin{document}\n\\section{Teste}\nFrase boa.\n\nOutra linha.\n\\end{document}\n'
  fs.writeFileSync(path.join(project(p), 'main.tex'), input)
  await page.addInitScript((p) => localStorage.setItem('lume.project', JSON.stringify(p)), p)
  await page.goto(process.env.LUME_TEST_URL || 'http://127.0.0.1:4377')
  await text('Visual')
  await page.locator('.writeLine').filter({ hasText: 'Frase boa.' }).click()
  await key('Home')
  await key('Shift+End')
  await title('Reescrever no editor')
  assert.equal(await page.locator('.excerpt').innerText(), 'Frase boa.')
  const q = 'Substitua boa por clara e preserve os demais caracteres.'
  await page.locator('.inlineWriting textarea').fill(q)
  let sent
  await page.route('**/api/ai', async (route) => {
    const { context } = route.request().postDataJSON()
    sent = context
    if (
      process.env.LUME_REAL_INLINE === 'yes' &&
      JSON.stringify(context.files) === JSON.stringify({ 'main.tex': 'Frase boa.' }) &&
      !context.instructions
    )
      return route.continue()
    await route.fulfill({
      json: proposals(
        {
          answer: '**Clareza**',
          edits: [{ name: 'main.tex', before: 'boa', after: 'clara', reason: 'Teste' }],
        },
        context,
        p,
      ),
    })
  })
  await text('Gerar proposta')
  await page.locator('.excerpt ins').first().waitFor({ timeout: 110000 })
  assert.deepEqual(sent.files, { 'main.tex': 'Frase boa.' })
  assert.equal(source(), input)
  assert.ok((await page.locator('.excerpt ins').innerText()).includes('clara'))
  const response = page.waitForResponse((r) => r.url().endsWith('/api/compile'), { timeout: 120000 })
  await text('Aplicar e compilar')
  assert.ok((await (await response).json()).ok)
  assert.equal(source(), input.replace('boa', 'clara'))
  await title('Assistente IA')
  await text('Desfazer edição da IA')
  await page.getByText('Desfazer edição da IA', { exact: true }).waitFor({ state: 'hidden' })
  await page.locator('.writeLine').filter({ hasText: 'Frase boa.' }).waitFor()
  assert.equal(source(), input)
  await title('Close')
  await page.locator('.writeLine').filter({ hasText: 'Outra linha' }).click()
  await key('End')
  await title('Inserir no documento')
  await page.locator('.insertBlock textarea').fill('a^2+b^2')
  await page.locator('.insertBlock .primary').click()
  await page.locator('.inlineObject .katex').waitFor()
  await title('Inserir no documento')
  await page.locator('.insertBlock').getByText('Tabela', { exact: true }).click()
  await page.locator('.insertBlock .primary').click()
  await page.locator('.writerAsset table').click()
  await page.locator('.modal td input').first().fill('Method')
  await page.locator('.gridTools').getByText('Linha', { exact: true }).click()
  await page.locator('.gridTools').getByText('Coluna', { exact: true }).click()
  assert.equal(await page.locator('.modal td input').count(), 16)
  await page.locator('.modal td input').last().fill('Sample')
  await title('Direita')
  await page.locator('.modal .primary').click()
  const build = page.waitForResponse((r) => r.url().endsWith('/api/compile'), { timeout: 120000 })
  await key('Control+Enter')
  const r = await (await build).json()
  assert.ok(r.ok, r.log.slice(-480))
  assert.ok(source().includes('Sample') && source().includes('$a^2+b^2$'))
  assert.deepEqual(errors, [])
  console.log('PASS • inline diff, apply & compile, undo, math insertion and table resizing')
} catch (e) {
  await page.screenshot({ path: 'work/inline-fail.png' })
  throw e
} finally {
  await browser.close()
  if (path.dirname(project(p)) === root && p.startsWith('Teste Revisao ')) {
    fs.rmSync(project(p), { recursive: true, force: true })
    fs.rmSync(store(p), { recursive: true, force: true })
  }
}
