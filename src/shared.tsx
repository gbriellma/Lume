import React, { useState, useEffect, useRef } from 'react'
import {
  X,
  FileText,
  FileCode2,
  BookOpen,
  Image as Photo,
  File,
  FileSpreadsheet,
  ChevronRight,
  ChevronDown,
  Folder,
  FolderOpen,
} from 'lucide-react'
export const api = async (task: string, body: any = {}, signal?: AbortSignal) => {
  const r = await fetch('/api/' + task, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Lume': '1' },
    body: JSON.stringify(body),
    signal,
  })
  const json = await r.json()
  if (!r.ok) throw Error(json.error || r.statusText)
  return json
}
export const url = (task: string, b: any) => '/api/' + task + '?' + new URLSearchParams(b)
export const leaf = (s: string) => s.split('/').pop()!
export const parent = (s: string) => (s.includes('/') ? s.slice(0, s.lastIndexOf('/') + 1) : '')
export const isImg = (s: string) => /\.(png|jpg|jpeg|bmp|gif|svg|webp|tiff?)$/i.test(s)
export const isPdf = (s: string) => /\.pdf$/i.test(s)
export const bytes = (n: number) =>
  n < 1024 ? n + ' B' : n < 1048576 ? Math.round(n / 1024) + ' KB' : (n / 1048576).toFixed(1) + ' MB'
export const readData = (f: Blob) =>
  new Promise<string>((resolve, reject) => {
    let reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1])
    reader.onerror = reject
    reader.readAsDataURL(f)
  })
export function usePref<T>(key: string, initial: T) {
  const [v, set] = useState<T>(() => {
    try {
      return JSON.parse(localStorage.getItem('lume.' + key) ?? 'null') ?? initial
    } catch {
      return initial
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem('lume.' + key, JSON.stringify(v))
    } catch {}
  }, [key, v])
  return [v, set] as const
}
export function Btn({
  icon: Icon,
  label,
  children,
  onClick,
  active,
  className = '',
  size = 17,
  ...props
}: any) {
  return (
    <button
      {...props}
      title={label}
      aria-label={label}
      className={'btn ' + (children ? 'withText ' : '') + (active ? 'active ' : '') + className}
      onClick={onClick}
    >
      {Icon && <Icon size={size} />} {children}
    </button>
  )
}
export function FileIcon({ name, img, size = 16 }: any) {
  if (isImg(name) && img && !/\.tiff?$/i.test(name)) return <img className="thumb" src={img} />
  const [I, color] = /\.bib$/i.test(name)
    ? [BookOpen, '#d68b21']
    : isImg(name)
      ? [Photo, '#14a187']
      : isPdf(name)
        ? [FileText, '#dc6267']
        : /\.tex$/i.test(name)
          ? [FileText, '#6a59ce']
          : /\.csv$/i.test(name)
            ? [FileSpreadsheet, '#119884']
            : [FileCode2, '#6684ae']
  return <I color={color} size={size} />
}
export function Modal({ title, close, children, wide = false }: any) {
  return (
    <div
      className="shade"
      onMouseDown={(e) => {
        if (e.currentTarget === e.target) close()
      }}
    >
      <section role="dialog" aria-label={title} className={'modal ' + (wide ? 'wide' : '')}>
        <header>
          <strong>{title}</strong>
          <Btn label="Fechar / Close" icon={X} onClick={close} />
        </header>
        <div className="inside">{children}</div>
      </section>
    </div>
  )
}
export function Split({ vertical, onChange, className = '' }: any) {
  return (
    <div
      className={'split ' + (vertical ? 'horizontal ' : '') + className}
      onPointerDown={(e) => {
        const el = e.currentTarget
        el.setPointerCapture(e.pointerId)
        const start = vertical ? e.clientY : e.clientX
        el.onpointermove = (ev) => onChange((vertical ? ev.clientY : ev.clientX) - start)
        el.onlostpointercapture = () => {
          el.onpointermove = null
        }
      }}
    />
  )
}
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
