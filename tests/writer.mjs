import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { root, store, project, create, scan, sample } from '../server/files.mjs'
import { randomUUID } from 'node:crypto'
const p = 'Teste Visual ' + randomUUID()
const exe =
  process.env.LOCALAPPDATA +
  '/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-win64/chrome-headless-shell.exe'
const b = await chromium.launch(fs.existsSync(exe) ? { executablePath: exe } : {})
const page = await b.newPage({ viewport: { width: 1460, height: 920 } })
const errors = []
page.on('pageerror', (e) => {
  errors.push(e.message)
  console.error(e.message)
})
page.setDefaultTimeout(6000)
const s = String.raw`\documentclass{article}
\usepackage{amsmath,booktabs,graphicx}
\title{Original}
\author{Autor}
\newcommand{\cvitem}[2]{\textbf{#1} #2}
\begin{document}
\maketitle
\section{First}
Alpha some text.

\cvitem{Developer}{May}

\begin{enumerate}
\item One
\item Two
\end{enumerate}

\section{Second}
An equation $a+b$.

\begin{figure}[ht]
\includegraphics[width=0.55\linewidth]{plot.png}
\caption{Before}
\end{figure}

\begin{table}[ht]
\begin{tabular}{lr}
Name & Score \\
John & 22 \\
\end{tabular}
\end{table}
\end{document}
`
const text = (value) => page.getByText(value, { exact: true }).first().click()
const key = (k) => page.keyboard.press(k)
const modalSave = () => page.locator('.modal .primary').click()
try {
  create({ name: p })
  fs.copyFileSync(path.join(project(sample), 'figuras/espectro.png'), path.join(project(p), 'plot.png'))
  fs.writeFileSync(path.join(project(p), 'main.tex'), s)
  await page.addInitScript((p) => localStorage.setItem('lume.project', JSON.stringify(p)), p)
  await page.goto(process.env.LUME_TEST_URL || 'http://127.0.0.1:4377')
  await text('Visual')
  await page.locator('.metaHead').click()
  await page.locator('.modal textarea').first().fill('New title')
  await modalSave()
  await page.locator('.writeLine').filter({ hasText: 'Alpha' }).click()
  await key('Home')
  await key('Shift+End')
  await key('Control+b')
  await key('End')
  await key('Shift+ArrowLeft')
  await key('Shift+ArrowLeft')
  await key('Shift+ArrowLeft')
  await page.locator('[title="Editar com IA"]').click()
  await page.locator('[title="Conferir envio"]').click()
  const outgoing = JSON.parse(await page.locator('.modal pre').innerText())
  assert.equal(outgoing.context.files['main.tex'], 'xt.')
  await page.locator('.modal header .btn').click()
  await page.locator('[title="Close"]').click()
  await page.locator('.w-item.ordered').last().click()
  await key('End')
  await key('Enter')
  await page.keyboard.insertText('Three')
  await key('Enter')
  await key('Enter')
  await page.keyboard.insertText('After list')
  await page.locator('.writerAsset').filter({ hasText: 'Developer' }).click()
  await page.locator('.modal textarea').last().fill('June')
  await modalSave()
  await page.locator('.inlineObject .katex').first().click()
  await page.locator('.modal textarea').first().fill('a^2+b^2')
  await modalSave()
  await page.locator('.writerAsset img').first().click()
  await page.locator('.modal input[type=range]').focus()
  await key('ArrowRight')
  await page.locator('.modal select').last().selectOption('[htbp]')
  await page.locator('.modal input').last().fill('Figure test')
  await modalSave()
  await page.locator('.writerAsset td').last().click()
  await page.locator('.modal td input').last().fill('32')
  await modalSave()
  await page.locator('.w-section').last().click()
  await page.locator('[title="Subir seção"]').click()
  await text('Código')
  await key('Control+s')
  await page.waitForTimeout(800)
  const out = scan(project(p), true).texts['main.tex']
  console.log(out)
  for (const expected of [
    '\\title{New title}',
    '\\textbf{Alpha some text.}',
    '\\cvitem{Developer}{June}',
    '$a^2+b^2$',
    '32',
    '\\newcommand{\\cvitem}[2]{\\textbf{#1} #2}',
  ])
    assert.ok(out.includes(expected), expected)
  assert.ok(/\\item Three\s*\\end\{enumerate\}\s*After list/.test(out))
  assert.ok(
    out.includes('width=0.56\\linewidth') &&
      out.includes('\\begin{figure}[htbp]') &&
      out.includes('\\caption{Figure test}'),
  )
  assert.ok(out.indexOf('Second') < out.indexOf('First'))
  const response = page.waitForResponse((r) => r.url().endsWith('/api/compile'), { timeout: 90000 })
  await key('Control+Enter')
  const r = await (await response).json()
  assert.ok(r.ok, r.log?.slice(-700))
  assert.deepEqual(errors, [])
  console.log('PASS • metadata, rich selection, macro arguments, equations, table, section move, typesetting')
} finally {
  await b.close()
  if (path.dirname(project(p)) === root && p.startsWith('Teste Visual ')) {
    fs.rmSync(project(p), { recursive: true, force: true })
    fs.rmSync(store(p), { recursive: true, force: true })
  }
}
