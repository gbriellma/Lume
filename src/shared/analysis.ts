import { parent, leaf, isImg } from './files'
export const texFiles = (texts: Record<string, string>) =>
  Object.entries(texts).filter(([n]) => /\.tex$/i.test(n))
export function analyse(texts: Record<string, string>, main: string, files: any[]) {
  const tex = texFiles(texts),
    join = tex.map(([n, s]) => s).join('\n')
  const labels = Array.from(join.matchAll(/\\label\{([^{}]+)\}/g), (m) => m[1])
  const refs = Object.entries(texts)
    .filter(([n]) => /\.bib$/i.test(n))
    .flatMap(([name, s]) =>
      Array.from(s.matchAll(/@(\w+)\s*\{\s*([^,\s]+),([\s\S]*?)(?:\n\s*\}|(?=\n@)|$)/g), (m) => ({
        name,
        type: m[1],
        key: m[2],
        raw: m[0],
        title: m[3].match(/title\s*=\s*["{](.+?)[}"]\s*,?\s*(?:\n|$)/i)?.[1] || m[2],
        author: m[3].match(/author\s*=\s*["{](.+?)[}"]/i)?.[1],
        year: m[3].match(/year\s*=\s*["{]?(\d+)/i)?.[1],
      })),
    )
  const commands = tex.flatMap(([name, s]) =>
    Array.from(s.matchAll(/\\(?:newcommand|providecommand|renewcommand|def)\s*\{?\\(\w+)/g), (m) => ({
      name,
      command: m[1],
      line: s.slice(0, m.index).split('\n').length,
    })),
  )
  const outline: any[] = [],
    issues: any[] = [],
    seen = new Set()
  let wordCount = 0
  function parse(name: string) {
    if (seen.has(name) || !texts[name]) return
    seen.add(name)
    const s = texts[name]
    wordCount += (
      s
        .split('\\begin{document}')
        .pop()!
        .replace(
          /%.*|\\(?:cite\w*|label|ref|begin|end|input|include|includegraphics|bibliography\w*)\s*(?:\[.*?\])?\{[^}]*\}|\\\w+|\$[^$]*\$/g,
          ' ',
        )
        .match(/[\p{L}]{2,}/gu) || []
    ).length
    const stack: any[] = []
    const lines = s.split('\n')
    lines.forEach((str, i) => {
      const line = i + 1,
        loc = { line, name },
        txt = str.replace(/(?<!\\)%.*/, '')
      for (const m of txt.matchAll(
        /\\(chapter|section|subsection|subsubsection|part|title|input|include|caption|begin|end|(?:eq|auto|c|page)?ref|cite\w*|label)\*?(?:\[[^\]]*\])?\{([^}]*)\}/g,
      )) {
        const [, tag, value] = m
        if (['input', 'include'].includes(tag)) {
          let n = value.replace(/^\.\//, '')
          if (!n.endsWith('.tex')) n += '.tex'
          parse([parent(main) + n, parent(name) + n, n].find((n) => texts[n]) || n)
        } else if (tag === 'begin') {
          stack.push({ ...loc, value })
          if (value === 'abstract') outline.push({ ...loc, value: 'Resumo', tag })
          if (value === 'equation') outline.push({ ...loc, value: 'Equação • ' + line, tag: 'equation' })
        } else if (tag === 'end') {
          if (stack.at(-1)?.value === value) stack.pop()
          else issues.push({ ...loc, msg: '\\end{' + value + '} inesperado' })
        } else if (tag.endsWith('ref') || tag.startsWith('cite')) {
          for (const k of value.split(',').map((v) => v.trim()))
            if (tag.startsWith('cite') ? !refs.some((r) => r.key === k) : !labels.includes(k))
              issues.push({ ...loc, msg: 'Referência ausente • ' + k })
        } else if (tag === 'label') {
          if (labels.indexOf(value) !== labels.lastIndexOf(value))
            issues.push({ ...loc, msg: 'Label duplicado • ' + value })
        } else if (tag !== 'title') outline.push({ ...loc, value, tag })
      }
      if (/TODO|FIXME/.test(str)) issues.push({ ...loc, msg: str.trim(), info: true })
    })
    stack.forEach((o) => issues.push({ ...o, msg: 'Falta \\end{' + o.value + '}' }))
  }
  parse(main)
  const imgs = files.filter((f) => isImg(f.name))
  for (const f of imgs)
    if (!join.includes(leaf(f.name).split('.')[0]))
      issues.push({ name: f.name, msg: 'Imagem sem uso aparente', info: true })
  for (const r of refs)
    if (!join.includes(r.key))
      issues.push({ name: r.name, msg: 'Referência não citada • ' + r.key, info: true })
  return { refs, labels, commands, outline, issues, wordCount, imgs }
}
