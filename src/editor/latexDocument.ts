import { Schema, Fragment, Node as PMNode, Mark } from 'prosemirror-model'
export const schema = new Schema({
  nodes: {
    doc: { content: 'block+' },
    paragraph: {
      group: 'block',
      content: 'inline*',
      attrs: {
        kind: { default: 'paragraph' },
        ordered: { default: false },
        prefix: { default: '' },
        suffix: { default: '' },
        separator: { default: '\n\n' },
        original: { default: null },
        signature: { default: null },
      },
      toDOM: (n) => [
        'div',
        { class: 'writeLine w-' + n.attrs.kind + (n.attrs.ordered ? ' ordered' : '') },
        0,
      ],
    },
    asset: {
      group: 'block',
      atom: true,
      selectable: true,
      attrs: { kind: { default: 'raw' }, tex: { default: '' }, separator: { default: '\n\n' } },
      toDOM: (n) => ['div', { 'data-asset': n.attrs.kind }, n.attrs.tex],
    },
    latex: {
      inline: true,
      group: 'inline',
      atom: true,
      selectable: true,
      attrs: { tex: { default: '' } },
      toDOM: (n) => ['span', {}, n.attrs.tex],
    },
    text: { group: 'inline' },
  },
  marks: {
    bold: { parseDOM: [{ tag: 'strong' }, { tag: 'b' }], toDOM: () => ['strong', 0] },
    italic: {
      attrs: { macro: { default: 'textit' } },
      parseDOM: [{ tag: 'em' }, { tag: 'i' }],
      toDOM: () => ['em', 0],
    },
    underline: { parseDOM: [{ tag: 'u' }], toDOM: () => ['u', 0] },
    mono: { parseDOM: [{ tag: 'code' }], toDOM: () => ['code', 0] },
  },
})
export function groupEnd(s: string, start: number) {
  let depth = 0
  for (let i = start; i < s.length; i++) {
    if (s[i] === '\\') {
      i++
      continue
    }
    if (s[i] === '%') {
      const e = s.indexOf('\n', i)
      if (e < 0) return -1
      i = e
      continue
    }
    if (s[i] === '{') depth++
    if (s[i] === '}' && !--depth) return i
  }
  return -1
}
export function argsOf(tex: string) {
  const name = tex.match(/^\\[a-zA-Z@]+\*?(?:\[[^\]]*\])?/)
  const groups = [] as any[]
  if (!name) return groups
  let i = name[0].length
  while (i < tex.length) {
    while (/\s/.test(tex[i] || '')) i++
    if (tex[i] !== '{') break
    const end = groupEnd(tex, i)
    if (end < 0) break
    groups.push({ start: i + 1, end, value: tex.slice(i + 1, end) })
    i = end + 1
  }
  return groups
}
const formats = { textbf: 'bold', textit: 'italic', emph: 'italic', underline: 'underline', texttt: 'mono' }
const names = { bold: 'textbf', italic: 'textit', underline: 'underline', mono: 'texttt' }
export function escapeText(s: string) {
  return s.replace(
    /[\\{}%&#_$~^]/g,
    (c) =>
      ({ '\\': '\\textbackslash{}', '~': '\\textasciitilde{}', '^': '\\textasciicircum{}' })[c] || '\\' + c,
  )
}
export function inline(s: string, marks: readonly Mark[] = [], depth = 0): PMNode[] {
  const out: PMNode[] = []
  function plain(x: string) {
    if (x) out.push(schema.text(x.replace(/\r?\n/g, ' '), marks))
  }
  function token(x: string) {
    out.push(schema.node('latex', { tex: x }, null, marks))
  }
  if (depth > 24) {
    token(s)
    return out
  }
  let i = 0
  while (i < s.length) {
    const tail = s.slice(i)
    const raw = tail.match(/^[^\\$%{}~&#_^]+/)
    if (raw) {
      plain(raw[0])
      i += raw[0].length
      continue
    }
    const math = tail.match(/^\$\$[\s\S]+?\$\$|^\$(?:\\.|[^$\\])+\$|^\\\([\s\S]*?\\\)|^\\\[[\s\S]*?\\\]/)
    if (math) {
      token(math[0])
      i += math[0].length
      continue
    }
    if (tail[0] === '%') {
      const comment = tail.split('\n')[0]
      token(comment)
      i += comment.length
      continue
    }
    const cmd = tail.match(/^\\([A-Za-z@]+\*?)(?:\[[^\]]*\])?/)
    if (cmd) {
      const groups = argsOf(tail),
        end = groups.at(-1)?.end + 1 || cmd[0].length
      const key = formats[cmd[1]]
      if (
        typeof key === 'string' &&
        groups.length === 1 &&
        groups[0].value.length &&
        groups[0].start === cmd[0].length + 1
      ) {
        out.push(
          ...inline(
            groups[0].value,
            [...marks, schema.mark(key, key === 'italic' ? { macro: cmd[1] } : null)],
            depth + 1,
          ),
        )
      } else token(tail.slice(0, end))
      i += end
      continue
    }
    if (tail[0] === '{' && groupEnd(tail, 0) > 0) {
      const end = groupEnd(tail, 0) + 1
      token(tail.slice(0, end))
      i += end
      continue
    }
    const opaque = tail[0] === '\\' ? tail.slice(0, 2) : tail[0]
    token(opaque)
    i += opaque.length
  }
  return out
}
export function inlineTex(fragment: Fragment, point?: { offset: number; end: boolean; at?: number }) {
  let open: string[] = [],
    out = ''
  fragment.forEach((n, index) => {
    const next = n.marks.map((m) => m.attrs.macro || names[m.type.name])
    let shared = 0
    while (shared < next.length && shared < open.length && next[shared] === open[shared]) shared++
    out += '}'.repeat(open.length - shared)
    for (const name of next.slice(shared)) out += '\\' + name + '{'
    open = next
    if (
      point &&
      point.offset >= index &&
      point.offset <= index + n.nodeSize &&
      (!point.end || point.at === undefined)
    ) {
      const len = point.offset - index
      point.at =
        out.length + (n.isText ? escapeText(n.text!.slice(0, len)).length : len ? n.attrs.tex.length : 0)
    }
    out += n.isText ? escapeText(n.text || '') : n.attrs.tex || ''
  })
  return out + '}'.repeat(open.length)
}
export const headingKinds = [
  'part',
  'chapter',
  'section',
  'subsection',
  'subsubsection',
  'paragraphTitle',
  'tightsection',
]
export function blockTex(n: PMNode) {
  const k = n.attrs.kind
  if (n.type.name === 'asset') return n.attrs.tex
  if (n.attrs.original !== null && JSON.stringify(n.content.toJSON()) === n.attrs.signature)
    return n.attrs.original
  const inner = inlineTex(n.content)
  if (n.attrs.prefix || n.attrs.suffix) return n.attrs.prefix + inner + n.attrs.suffix
  if (headingKinds.includes(k)) return '\\' + (k === 'paragraphTitle' ? 'paragraph' : k) + '{' + inner + '}'
  if (k === 'bullet' || k === 'number')
    return (
      '\\begin{' +
      (k === 'bullet' ? 'itemize' : 'enumerate') +
      '}\n\\item ' +
      inner +
      '\n\\end{' +
      (k === 'bullet' ? 'itemize' : 'enumerate') +
      '}'
    )
  return inner
}
// Map a visual cursor to the actual LaTeX, including heading prefixes and escaped characters.
export function sourceOffset(n: PMNode, offset: number, end: boolean) {
  if (!n.isTextblock) return 0
  const point = { offset, end, at: undefined as number | undefined }
  const content = inlineTex(n.content, point)
  const raw = blockTex(n)
  const start = n.attrs.prefix?.length || Math.max(0, raw.replace(/\n/g, ' ').indexOf(content))
  return Math.min(raw.length, start + (point.at || 0))
}
export function serialize(doc: PMNode) {
  let out = ''
  doc.forEach((node, offset, i) => {
    out += (i ? node.attrs.separator : '') + blockTex(node)
  })
  return out
}
const opaqueEnvs = [
  'equation',
  'align',
  'alignat',
  'gather',
  'multline',
  'displaymath',
  'math',
  'figure',
  'table',
  'tabular',
  'tabularx',
  'longtable',
  'tikzpicture',
  'verbatim',
  'lstlisting',
  'minted',
  'thebibliography',
  'algorithm',
  'cases',
  'matrix',
  'array',
  'subfigure',
  'picture',
  'circuitikz',
  'axis',
]
const control =
  /^\\(?:begin|end|label|input|include|newpage|clearpage|pagebreak|maketitle|tableofcontents|bibliography|bibliographystyle|printbibliography|medskip|smallskip|bigskip|centering|vspace|sloppy|pagestyle|thispagestyle|setlength|newcommand|renewcommand|providecommand|documentclass|usepackage|geometry|titleformat|setlist|titlespacing|definecolor|hspace|raggedright|noindent\b$)\b/
const first = /^\\(part|chapter|(?:sub){0,2}section|paragraph|tightsection)(\*?)(?:\[[^\]]*\])?\s*\{/
const looksStandalone = (line: string) =>
  /^(?:%|\\item\b|\\\[|\$\$)/.test(line) ||
  first.test(line) ||
  control.test(line) ||
  (/^\\\w+(?:\[[^\]]*\])?\{/.test(line) &&
    !/^\\(?:textbf|textit|underline|emph|cite|ref|url|href|texttt|footnote)\b/.test(line))
export function parseBody(body: string) {
  const blocks: PMNode[] = [],
    lists: string[] = []
  let at = 0
  while (at < body.length) {
    const separator = body.slice(at).match(/^\s*/)?.[0] || ''
    at += separator.length
    if (at === body.length) break
    const rest = body.slice(at)
    let end = rest.indexOf('\n')
    if (end < 0) end = rest.length
    let line = rest.slice(0, end),
      kind = 'paragraph',
      prefix = '',
      suffix = '',
      asset = false
    const env = line.match(/^\\begin\{([\w*]+)\}/)?.[1]
    const name = env?.replace(/\*$/, '')
    if (env === 'itemize' || env === 'enumerate') lists.push(env)
    if (/^\\end\{(enumerate|itemize)\}/.test(line)) lists.pop()
    const title = line.match(first)
    if (env && opaqueEnvs.includes(name!)) {
      const closer = '\\end{' + env + '}',
        idx = rest.indexOf(closer)
      if (idx >= 0) end = idx + closer.length
      asset = true
      kind = name!
    } else if (title) {
      const close = groupEnd(rest, title[0].length - 1)
      if (close >= 0) {
        end = close + 1
        kind = title[1] === 'paragraph' ? 'paragraphTitle' : title[1]
        prefix = title[0]
        suffix = '}'
      } else {
        asset = true
        kind = 'raw'
      }
    } else if (/^\\\[|^\$\$/.test(line)) {
      const idx = rest.indexOf(line.startsWith('$$') ? '$$' : '\\]', 2)
      if (idx >= 0) end = idx + 2
      asset = true
      kind = 'formula'
    } else if (control.test(line) || line.startsWith('%')) {
      asset = true
      kind = line.startsWith('%') ? 'comment' : env || line.match(/^\\(\w+)/)?.[1] || 'raw'
    } else if (looksStandalone(line) && !/^\\item\b/.test(line)) {
      const groups = argsOf(rest)
      const last = groups.at(-1)
      if (last && last.end + 1 >= end) {
        end = last.end + 1
        asset = true
        kind = 'command'
      }
    } else {
      if (/^\\item\b/.test(line)) {
        prefix = line.match(/^\\item(?:\[[^\]]*\])?\s*/)?.[0] || ''
        kind = 'item'
      }
      while (end < rest.length) {
        const stop = rest.indexOf('\n', end + 1),
          finish = stop === -1 ? rest.length : stop
        const next = rest.slice(end + 1, finish).trim()
        if (!next || looksStandalone(next) || line.includes('%') || line.endsWith('\\\\')) break
        end = finish
        line = next
      }
    }
    const text = rest.slice(0, Math.max(1, end))
    at += text.length
    if (asset) blocks.push(schema.node('asset', { tex: text, kind, separator }))
    else {
      const inner = text.slice(prefix.length, text.length - suffix.length),
        content = Fragment.from(inline(inner))
      blocks.push(
        schema.node(
          'paragraph',
          {
            kind,
            separator,
            prefix,
            suffix,
            ordered: kind === 'item' && lists.at(-1) === 'enumerate',
            original: text,
            signature: JSON.stringify(content.toJSON()),
          },
          content,
        ),
      )
    }
  }
  return schema.node('doc', null, blocks.length ? blocks : [schema.node('paragraph')])
}
export function readDocument(s: string) {
  const raw = s.replace(/\r\n/g, '\n')
  const start = raw.match(/^[ \t]*\\begin\s*\{document\}/m)
  const from = start ? start.index! + start[0].length : 0
  const end = raw.lastIndexOf('\\end{document}')
  const body = raw.slice(from, end >= from ? end : raw.length)
  const doc = parseBody(body)
  const left = body.match(/^\s*/)?.[0] || ''
  const prefix = raw.slice(0, from) + left
  const suffix = raw.slice(from + left.length + serialize(doc).length)
  if (prefix + serialize(doc) + suffix !== raw) throw Error('Falha na conversão visual')
  return { prefix, doc, suffix }
}
