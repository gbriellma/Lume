import { argsOf } from './latexDocument'
import { isImg } from '../shared/files'
import { relative } from '../shared/roots'
import katex from 'katex'
export function el(tag, cls = '', value = '') {
  const node = document.createElement(tag)
  if (cls) node.className = cls
  if (value) node.textContent = value
  return node
}
export function preview(container, tex: string, a, block = false) {
  const t = a.t
  function formula(expr) {
    katex.render(expr.replace(/\\label\{[^}]*\}/g, ''), container, {
      displayMode: block,
      throwOnError: false,
      trust: false,
      maxSize: 12,
      maxExpand: 500,
    })
  }
  if (/^\$|^\\[\[(]/.test(tex)) {
    const count = tex.startsWith('$$') || tex.startsWith('\\') ? 2 : 1
    return formula(tex.slice(count, -count))
  }
  const env = tex.match(/^\\begin\{([\w*]+)\}/)?.[1]
  if (env && /^(equation|displaymath|math|align|multline|gather)/.test(env) && tex.endsWith('}')) {
    const body = tex.slice(tex.indexOf('}') + 1, tex.lastIndexOf('\\end{'))
    return formula(/^(align|gather|multline)/.test(env) ? '\\begin{aligned}' + body + '\\end{aligned}' : body)
  }
  const graphics = Array.from(tex.matchAll(/\\includegraphics(?:\[[^\]]*\])?\s*\{([^}]+)\}/g))
  const cap = tex.match(/\\caption(?:\[[^\]]*\])?\{([^}]+)\}/)?.[1]
  if (graphics.length) {
    for (const m of graphics) {
      const file =
        [relative(a.main, m[1]), relative(a.active, m[1]), m[1]].find((n) =>
          a.files.some((f) => f.name === n),
        ) || a.imgs.find((f) => f.name.endsWith('/' + m[1] + '.png'))?.name
      if (file && isImg(file)) {
        const img = new Image()
        img.src = a.src(file)
        img.alt = m[1]
        const width = Number(
          m[0].match(/width\s*=\s*([\d.]+)\\(?:linewidth|textwidth|columnwidth)/)?.[1] || 1,
        )
        img.style.width = Math.min(graphics.length > 1 ? 45 : 95, width * 95) + '%'
        container.append(img)
      } else container.append(el('span', 'macroTag', m[1]))
    }
    if (cap) container.append(el('div', 'wcaption', cap))
    return
  }
  const table = readTable(tex)
  if (table) {
    const node = el('table')
    for (const [i, cells] of table.rows.entries()) {
      const row = el('tr')
      for (const s of cells) row.append(el(i ? 'td' : 'th', '', s.replace(/\\textbf\{([^}]*)\}/g, '$1')))
      node.append(row)
    }
    container.append(node)
    if (cap) container.append(el('div', 'wcaption', cap))
    return
  }
  if (
    tex === '\\maketitle' ||
    tex === '\\end{abstract}' ||
    tex === '\\end{itemize}' ||
    tex === '\\end{enumerate}'
  )
    return container.classList.add('ghostTex')
  if (tex === '\\begin{abstract}')
    return container.append(el('strong', 'abstractTitle', t('Resumo', 'Abstract')))
  if (tex === '\\begin{itemize}' || tex === '\\begin{enumerate}') return container.classList.add('ghostTex')
  const cite = tex.match(/^\\(?:cite\w*|(?:eq|auto)?ref)\{(.+)\}$/)
  if (cite) {
    const r = a.refs.find((r) => r.key === cite[1])
    const tag = el(
      'span',
      'refTag',
      '[' + (r?.author ? r.author.split(' and ')[0] + ', ' + (r.year || '') : cite[1]) + ']',
    )
    tag.title = r?.title || tex
    container.append(tag)
    return
  }
  if (tex === '\\\\') {
    container.append(el('br'))
    return
  }
  if (/^\\[%$&#_{}]$/.test(tex)) {
    container.textContent = tex[1]
    return
  }
  if (tex === '~') {
    container.textContent = '\u00a0'
    return
  }
  const groups = argsOf(tex),
    name = tex.match(/^\\(\w+)/)?.[1]
  if (name === 'input' || name === 'include') {
    const n = groups[0]?.value
    container.append(el('span', 'macroTag', t('Arquivo', 'File') + '  ↗  ' + n))
    return
  }
  if (tex.startsWith('%')) {
    container.append(el('span', 'commentTag', tex.slice(1).trim() || '…'))
    return
  }
  if (
    groups.length &&
    name &&
    !['begin', 'end', 'label', 'bibliography', 'bibliographystyle', 'vspace', 'hspace'].includes(name)
  ) {
    if (name !== 'href') container.append(el('span', 'macroName', name))
    groups.slice(name === 'href' ? 1 : 0).forEach((g) => {
      if (!g.value) return
      const node = el(
        'span',
        'argument',
        g.value.replace(/\\(?:textbf|textit|emph)\{([^{}]*)\}/g, '$1').replace(/\\([%&_])/g, '$1'),
      )
      container.append(node)
    })
    return
  }
  container.append(el('span', 'macroTag', tex.length > 110 ? tex.slice(0, 109) + '…' : tex))
}
export function readTable(raw: string) {
  const match = raw.match(/\\begin\{tabular\}\{[lrc|]+\}([\s\S]*?)\\end\{tabular\}/)
  if (!match) return null
  const source = match[1]
  const cleaned = source.replace(/\\(?:toprule|midrule|bottomrule|hline)\b/g, '')
  const rows = cleaned
    .split('\\\\')
    .filter((s) => s.trim())
    .map((s) => s.split(/(?<!\\)&/).map((x) => x.trim()))
  if (!rows.length || rows.some((r) => r.length !== rows[0].length)) return null
  return { rows, source }
}
