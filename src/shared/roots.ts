import { leaf, parent } from './files'
import { texFiles } from './analysis'
export function roots(texts: Record<string, string>) {
  return texFiles(texts)
    .filter(([, s]) => /^\s*\\documentclass\b/m.test(s))
    .map(([n]) => n)
    .sort((a, b) => +(leaf(b) === 'main.tex') - +(leaf(a) === 'main.tex') || a.length - b.length)
}
export function relative(base: string, ref: string) {
  const parts = parent(base).split('/').filter(Boolean)
  for (const p of ref.trim().replaceAll('\\', '/').split('/')) {
    if (p === '..') {
      if (!parts.length) return ''
      parts.pop()
    } else if (p && p !== '.') parts.push(p)
  }
  return parts.join('/')
}
const tex = (n) => (/\.tex$/i.test(n) ? n : n + '.tex')
export function dependencies(texts: Record<string, string>, root: string) {
  const visited = new Set<string>()
  function visit(n: string) {
    if (!n || visited.has(n) || !Object.hasOwn(texts, n)) return
    visited.add(n)
    const raw = texts[n].replace(/(?<!\\)%.*/g, '')
    for (const m of raw.matchAll(
      /\\(?:include|input|subfile)\s*(?:\{([^}]+)\}|([^\s{}]+))|\\(?:sub)?import\{([^}]*)\}\{([^}]+)\}/g,
    )) {
      const ref = tex(m[1] || m[2] || m[3] + m[4])
      visit([relative(root, ref), relative(n, ref), ref].find((f) => Object.hasOwn(texts, f)))
    }
  }
  visit(root)
  return Array.from(visited)
}
export function resolveRoot(
  texts: Record<string, string>,
  active: string,
  all: string[],
  pin: string,
  last: string,
) {
  if (pin && Object.hasOwn(texts, pin) && /\.tex$/i.test(pin)) return pin
  const current = texts[active] || ''
  const directive = current.match(/^\s*%\s*!tex\s+root\s*=\s*["']?([^"'\r\n]+?)["']?\s*$/im)?.[1]
  if (directive) {
    const n = relative(active, tex(directive))
    if (Object.hasOwn(texts, n)) return n
  }
  if (all.includes(active)) return active
  const fallback = all.includes(last) ? last : all[0]
  if (/\.tex$/i.test(active)) {
    const owners = all.filter((n) => dependencies(texts, n).includes(active))
    if (owners.length) return owners.includes(last) ? last : owners[0]
    for (let dir = parent(active); dir; dir = parent(dir.slice(0, -1))) {
      const candidate = all.find((x) => parent(x) === dir)
      if (candidate) return candidate
    }
  }
  return (
    fallback ||
    (/\.tex$/i.test(active) && Object.hasOwn(texts, active) ? active : texFiles(texts)[0]?.[0] || '')
  )
}
