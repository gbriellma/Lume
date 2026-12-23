import fs from 'node:fs'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const exe =
  process.env.LOCALAPPDATA +
  '/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-win64/chrome-headless-shell.exe'
const b = await chromium.launch(fs.existsSync(exe) ? { executablePath: exe } : {})
const page = await b.newPage({ viewport: { width: 1366, height: 820 } })
const faults = []
page.on('pageerror', (e) => faults.push(e.message))
const value = process.argv[2]
  ? fs.readFileSync(process.argv[2], 'utf8')
  : '## Resultado\n**Revisão**\n\n- [ ] Verificar dados\n\n~~~latex\n\\newcommand{\\a}{b}\n~~~\n\n|A|B|\n|-|-|\n|x|y|'
try {
  await page.addInitScript(
    (answer) =>
      localStorage.setItem(
        'lume.Análise espectral.chat',
        JSON.stringify([
          { q: 'Teste', provider: 'Codex', edits: [], answer: answer + '\n\n$\\alpha + \\beta$' },
        ]),
      ),
    value,
  )
  await page.goto(process.env.LUME_TEST_URL || 'http://127.0.0.1:4377')
  await page.locator('.aiToggle').click()
  const el = page.locator('.formatted')
  await el.first().waitFor({ timeout: 15000 })
  const count = await el.evaluate((el) =>
    ['h2', 'strong', 'pre', 'table', 'li.todo', '.todo input', '.katex'].map(
      (s) => el.querySelectorAll(s).length,
    ),
  )
  console.log(count)
  assert.ok(count.every((n) => n > 0))
  assert.equal(count[4], count[5])
  assert.equal(count[4], Array.from(value.matchAll(/^- \[ \]/gm)).length)
  assert.ok(!/## |\*\*|\x60{3}/.test(await el.innerText()))
  await page.locator('.todo input').first().click()
  await page.reload()
  await page.locator('.aiToggle').click()
  assert.ok(await page.locator('.todo input').first().isChecked())
  await titleExpand()
  async function titleExpand() {
    await page.locator('[title="Expandir conversa"]').click()
    await page.locator('.assistant.expanded .formatted').waitFor()
    await page.setViewportSize({ width: 390, height: 844 })
    await page.locator('.assistant .formatted').waitFor()
    assert.ok(await page.locator('.messages').evaluate((n) => n.scrollWidth <= n.clientWidth + 2))
  }
  assert.deepEqual(faults, [])
  console.log('Markdown, math and persistent tasks OK')
} finally {
  await b.close()
}
