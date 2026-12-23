import { chromium } from 'playwright'
import { project, create, store, root } from '../server/files.mjs'
import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
const p = 'Teste Raiz ' + randomUUID()
const exe =
  process.env.LOCALAPPDATA +
  '/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-win64/chrome-headless-shell.exe'
const b = await chromium.launch(fs.existsSync(exe) ? { executablePath: exe } : {})
const page = await b.newPage({ viewport: { width: 1366, height: 820 } })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
const folder = project(p)
const base = process.env.LUME_TEST_URL || 'http://127.0.0.1:4377'
const doc = (n) => '\\documentclass{article}\n\\begin{document}\n' + n + '\n\\end{document}\n'
async function compile(expected, word) {
  const response = page.waitForResponse((r) => r.url().endsWith('/api/compile'), { timeout: 120000 })
  await page.keyboard.press('Control+Enter')
  const result = await (await response).json()
  console.log('Expected', expected, 'compiled', result.main)
  assert.equal(result.main, expected)
  assert.ok(result.ok, result.log.slice(-500))
  await page.locator('.right .textLayer').filter({ hasText: word }).first().waitFor({ timeout: 15000 })
}
try {
  create({ name: p })
  fs.writeFileSync(path.join(folder, 'main.tex'), doc('Alpha'))
  fs.writeFileSync(path.join(folder, 'ten.tex'), doc('Bravo \\input{sec}'))
  fs.writeFileSync(path.join(folder, 'sec.tex'), 'Fragment\n')
  fs.writeFileSync(path.join(folder, 'part.tex'), '% !TeX root = main.tex\n')
  await page.addInitScript((x) => localStorage.setItem('lume.project', JSON.stringify(x)), p)
  await page.goto(base)
  await page.locator('.cm-content').waitFor()
  await compile('main.tex', 'Alpha')
  const open = (n) => page.locator('.node[title="' + n + '"]').click()
  await open('ten.tex')
  await compile('ten.tex', 'Bravo')
  await open('sec.tex')
  await compile('ten.tex', 'Fragment')
  await open('part.tex')
  await page.locator('.right .textLayer').filter({ hasText: 'Alpha' }).first().waitFor({ timeout: 10000 })
  await open('ten.tex')
  await page.locator('.right .textLayer').filter({ hasText: 'Bravo' }).first().waitFor({ timeout: 10000 })
  await page.reload()
  await page.locator('.right .textLayer').filter({ hasText: 'Bravo' }).first().waitFor({ timeout: 10000 })
  await page.locator('.top .compile button').last().click()
  await page.locator('.modal select').first().selectOption('main.tex')
  await page.keyboard.press('Escape')
  await compile('main.tex', 'Alpha')
  await page.locator('.top .compile button').last().click()
  await page.locator('.modal select').first().selectOption('')
  await page.keyboard.press('Escape')
  await compile('ten.tex', 'Bravo')
  // Hold a successful response while a different root is selected and queued.
  let release, ready
  const gate = new Promise((r) => (release = r)),
    waiting = new Promise((r) => (ready = r))
  await page.route(
    '**/api/compile',
    async (route) => {
      const response = await route.fetch({ timeout: 90000 })
      ready()
      await gate
      await route.fulfill({ response })
    },
    { times: 1 },
  )
  await page.keyboard.press('Control+Enter')
  await waiting
  await open('main.tex')
  const queued = page.waitForResponse(
    (r) => r.url().endsWith('/api/compile') && r.request().postDataJSON().main === 'main.tex',
    { timeout: 120000 },
  )
  await page.keyboard.press('Control+Enter')
  release()
  assert.equal((await (await queued).json()).main, 'main.tex')
  await page.locator('.right .textLayer').filter({ hasText: 'Alpha' }).first().waitFor({ timeout: 10000 })
  assert.equal(await page.locator('.right .textLayer').filter({ hasText: 'Bravo' }).count(), 0)
  await page.route(
    '**/api/compile',
    (r) => r.fulfill({ json: { ok: false, main: 'main.tex', time: Date.now(), log: 'Test failure' } }),
    { times: 1 },
  )
  await page.keyboard.press('Control+Enter')
  await page.locator('.modal').first().waitFor()
  await page.keyboard.press('Escape')
  await page.locator('.stalePdf').waitFor({ timeout: 6000 })
  await open('ten.tex')
  await page.locator('.right .textLayer').filter({ hasText: 'Bravo' }).first().waitFor({ timeout: 10000 })
  assert.equal(await page.locator('.stalePdf').count(), 0)
  assert.deepEqual(errors, [])
  console.log('PASS • root switching, include, directive, cache, reload, pin')
} finally {
  await b.close()
  if (path.dirname(folder) === root && p.startsWith('Teste Raiz ')) {
    fs.rmSync(folder, { recursive: true, force: true })
    fs.rmSync(store(p), { recursive: true, force: true })
  }
}
