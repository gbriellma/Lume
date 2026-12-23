// Local keyword search. Return original text plus source offsets, never model-generated summaries.
const fold = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const ignored = new Set(
  'uma uns para com das dos nos pelo por pela como que quais entre sobre the from and with for what are this that'.split(
    ' ',
  ),
)
export function passages(texts, query, limit = 12) {
  const words = Array.from(new Set(fold(query).match(/[\p{L}\d_-]{2,}/gu) || []))
    .filter((w) => !ignored.has(w))
    .slice(0, 12)
  const hits = []
  if (!words.length) return hits
  for (const [name, raw] of Object.entries(texts)) {
    if (!/\.(tex|bib|md|txt|csv|tsv|tikz|sty|cls|dat)$/i.test(name)) continue
    const lines = raw.replaceAll('\r\n', '\n').split('\n')
    let section = '',
      current = '',
      start = 0
    function push() {
      const text = current.trimEnd()
      if (text) {
        const s = fold(text),
          head = fold(section)
        let score = 0
        for (const w of words) {
          const idx = s.indexOf(w)
          if (idx >= 0) score += 5 + (head.includes(w) ? 2 : 0) + (s.indexOf(w, idx + w.length) >= 0 ? 1 : 0)
        }
        if (score) {
          hits.push({ name, line: start + 1, text, section, score })
          if (hits.length > limit * 3) {
            hits.sort((a, b) => b.score - a.score)
            hits.length = limit
          }
        }
      }
      current = ''
    }
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]
      const title = line.match(/^\s*\\(?:chapter|(?:sub){0,2}section)\*?\{([^}]+)\}/)?.[1]
      if (!line.trim() || title || current.length + line.length > 1500) push()
      if (title) section = title
      if (!line.trim()) continue
      if (!current) start = i
      if (line.length > 1550) {
        for (let k = 0; k < line.length; k += 1500) {
          current = line.slice(k, k + 1500)
          push()
        }
      } else current += line + '\n'
    }
    push()
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, limit)
}
