import { chromium } from 'playwright'
import { create, project, store, sample, scan, root } from '../server/files.mjs'
import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
const p = 'Teste Telas ' + randomUUID()
const exe =
  process.env.LOCALAPPDATA +
  '/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-win64/chrome-headless-shell.exe'
const b = await chromium.launch(fs.existsSync(exe) ? { executablePath: exe } : {})
const context = await b.newContext({ viewport: { width: 1440, height: 910 } })
const faults = []
context.on('page', (page) => {
  page.setDefaultTimeout(8500)
  page.on('pageerror', (e) => {
    console.error('Error', e.message, e.stack?.slice(0, 230))
    faults.push(e.message)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text().slice(0, 170))
  })
})
const main = await context.newPage()
const title = (s, page = main) =>
  page
    .locator('[title="' + s + '"]')
    .first()
    .click()
const popup = async (s) => {
  const wait = main.waitForEvent('popup')
  await title(s)
  const child = await wait
  await child.locator('.windowTop').waitFor()
  return child
}
const snap = async (child, name) => child.screenshot({ path: 'work/' + name + '.png' })
try {
  create({ name: p, copy: sample })
  const file = path.join(project(p), 'main.tex')
  fs.writeFileSync(
    file,
    '\\documentclass{article}\n\\begin{document}\n\\section{Chapter}\nAlpha text\n\\newpage\nOmega\n\\end{document}\n',
  )
  await main.addInitScript((p) => {
    if (location.protocol !== 'about:') localStorage.setItem('lume.project', JSON.stringify(p))
  }, p)
  await main.goto(process.env.LUME_TEST_URL || 'http://127.0.0.1:4377')
  await main.locator('.cm-content').waitFor()
  await title('Telas e janelas')
  await snap(main, 'telas')
  const pdf = await popup('Separar PDF')
  const visual = await popup('Separar Editor visual')
  const ai = await popup('Separar Assistente IA')
  const logs = await popup('Separar Compilação')
  const lib = await popup('Separar Biblioteca')
  await main.locator('.screenSettings form input').fill('Trabalho')
  await main.locator('.screenSettings form button').click()
  await main.keyboard.press('Escape')
  await logs.locator('.seg .btn').last().click()
  await logs.getByText('Chapter', { exact: false }).first().waitFor()
  await lib.locator('.mediaGrid button').first().click()
  await lib.locator('.shelfImage img').waitFor()
  console.log('Library + outline')
  await visual.bringToFront()
  await visual.locator('.writeLine').filter({ hasText: 'Alpha text' }).click()
  await visual.keyboard.press('End')
  await visual.keyboard.insertText(' Delta')
  await main.locator('.cm-content').filter({ hasText: 'Alpha text Delta' }).waitFor()
  await visual.keyboard.press('Control+Enter')
  await pdf.locator('.textLayer').filter({ hasText: 'Alpha text Delta' }).first().waitFor({ timeout: 90000 })
  await title('Próxima', pdf)
  await pdf.locator('.textLayer').filter({ hasText: 'Omega' }).first().waitFor()
  await title('Anterior', pdf)
  console.log('PDF + writer')
  await main.bringToFront()
  await main.locator('.cm-line').filter({ hasText: 'Delta' }).click()
  await main.keyboard.press('End')
  await main.keyboard.insertText(' Beta')
  await visual.locator('.writeLine').filter({ hasText: 'Delta Beta' }).waitFor()
  await main.keyboard.press('Control+Enter')
  await pdf.locator('.textLayer').filter({ hasText: 'Delta Beta' }).first().waitFor({ timeout: 90000 })
  assert.ok(scan(project(p), true).texts['main.tex'].includes('Delta Beta'))
  await ai.locator('.composer textarea').fill('Pergunta em revisão')
  await title('Reintegrar', ai)
  await main.locator('.assistant .composer textarea').waitFor()
  assert.equal(await main.locator('.assistant .composer textarea').inputValue(), 'Pergunta em revisão')
  await title('Close')
  await pdf.close()
  await main.locator('.right .textLayer').filter({ hasText: 'Delta Beta' }).first().waitFor()
  console.log('Dock OK')
  await title('Telas e janelas')
  await main.getByText('Reunir tudo').first().click()
  await main.waitForTimeout(250)
  assert.equal(context.pages().length, 1)
  await title('Restaurar Trabalho')
  await main.waitForTimeout(950)
  assert.equal(context.pages().length, 6)
  await main.getByText('Reunir tudo').first().click()
  assert.deepEqual(faults, [])
  console.log('PASS • five windows, two-way sync, refreshed PDF, preserved draft, dock and preset')
} catch (e) {
  for (const [i, c] of context.pages().entries()) await snap(c, 'winfail' + i).catch(() => {})
  throw e
} finally {
  await b.close()
  if (path.dirname(project(p)) === root && p.startsWith('Teste Telas ')) {
    fs.rmSync(project(p), { recursive: true, force: true })
    fs.rmSync(store(p), { recursive: true, force: true })
  }
}
