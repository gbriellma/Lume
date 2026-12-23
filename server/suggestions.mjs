import { safe, project } from './files.mjs'
const fold = (s) => s.normalize('NFKC').replace(/\s+/g, ' ').trim()
export function proposals(message, context, p, usage) {
  const edits = [],
    blocked = [],
    citations = [],
    seen = new Set()
  const files = context.files || {},
    allowed = context.editable || Object.keys(files)
  const evidence = [
    ...Object.values(files),
    ...(context.pages || []).map((p) => p.text),
    ...(context.excerpts || []).map((x) => x.text),
  ].join('\n')
  const values = (s) => s.match(/\b\d+(?:[.,]\d+)?%?/g) || []
  const knownNumbers = new Set(values(evidence))
  for (const entry of !['consult', 'plan'].includes(context.mode) && Array.isArray(message.edits)
    ? message.edits
    : []) {
    const { name, before, after, reason } = entry || {}
    const creating =
      before === '' &&
      !Object.hasOwn(files, name) &&
      context.newFiles?.includes(name) &&
      /\.(tex|bib|md|txt|csv)$/i.test(name)
    if (
      typeof name !== 'string' ||
      typeof before !== 'string' ||
      typeof after !== 'string' ||
      before === after
    ) {
      blocked.push('Formato inválido')
      continue
    }
    try {
      safe(project(p), name)
    } catch {
      blocked.push('Caminho inválido')
      continue
    }
    if (!creating && (!allowed.includes(name) || !Object.hasOwn(files, name))) {
      blocked.push(name + ' • sem permissão')
      continue
    }
    if (!creating && (!before || files[name].split(before).length !== 2)) {
      blocked.push(name + ' • trecho ausente ou ambíguo')
      continue
    }
    const start = creating ? 0 : files[name].indexOf(before),
      end = start + before.length
    if (
      seen.has(name) &&
      edits.some((e) => e.name === name && (creating || (e.start < end && start < e.end)))
    ) {
      blocked.push(name + ' • sobreposição')
      continue
    }
    seen.add(name)
    const numbers = [...new Set(values(after))].filter((n) => !knownNumbers.has(n))
    edits.push({
      name,
      before,
      after,
      reason: typeof reason === 'string' ? reason : '',
      create: !!creating,
      start,
      end,
      numbers,
    })
  }
  const sources = Array.isArray(message.sources) ? message.sources : []
  for (const ref of sources) {
    if (!ref || typeof ref.quote !== 'string' || ref.quote.trim().length < 8 || typeof ref.name !== 'string')
      continue
    const page = context.pages?.find((x) => x.file === ref.name && x.page === ref.page)
    const excerpt =
      ref.page === 0 &&
      context.excerpts?.find((x) => x.name === ref.name && fold(x.text).includes(fold(ref.quote)))
    const content =
      page?.text ??
      (excerpt ? excerpt.text : ref.page === 0 && Object.hasOwn(files, ref.name) ? files[ref.name] : '')
    if (!content || !fold(content).includes(fold(ref.quote))) continue
    const line = content.indexOf(ref.quote)
    citations.push({
      name: ref.name,
      page: ref.page,
      quote: ref.quote,
      ...(excerpt ? { excerpt: true } : {}),
      line:
        line < 0
          ? excerpt?.line || null
          : (excerpt?.line || 1) - 1 + content.slice(0, line).split('\n').length,
    })
  }
  return { answer: String(message.answer || ''), edits, blocked, citations, usage }
}
