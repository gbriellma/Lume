import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { root, store, project, create, scan, sample } from '../server/files.mjs'
import { paths } from '../server/compiler.mjs'
import { proposals } from '../server/suggestions.mjs'
const p = 'Teste Agente ' + randomUUID()
const exe =
  process.env.LOCALAPPDATA +
  '/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-win64/chrome-headless-shell.exe'
const b = await chromium.launch(fs.existsSync(exe) ? { executablePath: exe } : {})
const page = await b.newPage({ viewport: { width: 1440, height: 900 } })
const errors = []
page.on('pageerror', (e) => {
  errors.push(e.message)
  console.error(e.message)
})
page.setDefaultTimeout(7000)
const source = () => scan(project(p), true).texts
const text = (s) => page.getByText(s, { exact: true }).first().click()
const title = (s) =>
  page
    .locator('[title="' + s + '"]')
    .first()
    .click()
const file = 'parts/new.tex'
try {
  create({ name: p, copy: sample })
  const pdf = paths(sample, 'main.tex').pdf
  if (fs.existsSync(pdf)) fs.copyFileSync(pdf, path.join(project(p), 'article.pdf'))
  const start = source()
  await page.addInitScript((p) => localStorage.setItem('lume.project', JSON.stringify(p)), p)
  await page.goto(process.env.LUME_TEST_URL || 'http://127.0.0.1:4377')
  await page.locator('.cm-content').waitFor()
  await title('Assistente IA')
  await title('Ações de IA')
  await text('Refinar escrita acadêmica')
  await title('Contexto e permissões')
  const modal = page.locator('.modal')
  await modal.locator('select').selectOption('document')
  await modal
    .locator('.accessList')
    .first()
    .locator('.row')
    .filter({ hasText: 'secoes/resultados.tex' })
    .first()
    .locator('input')
    .last()
    .uncheck()
  await modal.getByPlaceholder('secoes/metodo.tex').fill(file)
  await text('Autorizar')
  if (fs.existsSync(pdf)) await modal.getByText('article.pdf', { exact: true }).click()
  await modal.locator('.passagePicker summary').click()
  await modal.locator('.passagePicker input').first().fill('espectral')
  await modal.locator('.passagePicker form .btn').click()
  await modal.locator('.passageResults input').first().check()
  await text('Confirmar contexto')
  await modal.waitFor({ state: 'hidden', timeout: 12000 })
  let context
  await page.route('**/api/ai', async (route) => {
    context = route.request().postDataJSON().context
    const e = proposals(
      {
        answer: '## Teste\n\n**Exemplo de edição**',
        edits: [
          {
            name: 'main.tex',
            before: '\\section{Introdução}',
            after: '\\section{Introdução}\n\\input{parts/new}',
          },
          { name: 'secoes/resultados.tex', before: 'Conclusão', after: 'Limitações' },
          { name: file, before: '', after: 'Example text.' },
        ],
        sources: [],
      },
      context,
      p,
    )
    await route.fulfill({ json: e })
  })
  await title('Enviar')
  await page.locator('.proposal').first().waitFor()
  assert.equal(context.excerpts.length, 1)
  assert.ok(context.editable.includes('main.tex'))
  assert.ok(!context.editable.includes('secoes/resultados.tex'))
  if (fs.existsSync(pdf)) assert.equal(context.pages.length, 3)
  assert.equal(await page.locator('.proposal').count(), 2)
  assert.deepEqual(start, source())
  await text('Testar no PDF')
  await page.locator('.proof canvas').first().waitFor({ timeout: 120000 })
  assert.deepEqual(start, source())
  await page.locator('.modal header .btn').click()
  await text('Aceitar todas')
  await page.getByText('Desfazer edição da IA').waitFor()
  assert.equal(source()[file], 'Example text.')
  assert.equal(source()['secoes/resultados.tex'], start['secoes/resultados.tex'])
  await text('Desfazer edição da IA')
  await page.getByText('Desfazer edição da IA').waitFor({ state: 'hidden' })
  assert.deepEqual(source(), start)
  assert.deepEqual(errors, [])
  console.log('PASS • load PDF text, permissions, multi-file diff, new file preview and undo')
} catch (e) {
  await page.screenshot({ path: 'work/agent-error.png' })
  throw e
} finally {
  await b.close()
  if (path.dirname(project(p)) === root && p.startsWith('Teste Agente ')) {
    fs.rmSync(project(p), { recursive: true, force: true })
    fs.rmSync(store(p), { recursive: true, force: true })
  }
}
