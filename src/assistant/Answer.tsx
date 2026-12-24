import React, { useState, useMemo } from 'react'
import Markdown from 'react-markdown'
import gfm from 'remark-gfm'
import math from 'remark-math'
import katex from 'rehype-katex'
import { Btn } from '../shared/controls'
import { usePref } from '../shared/usePref'
import { Copy, Check, ListPlus, FileText } from 'lucide-react'
import './answer.css'

function Snippet({ children, lang, t }: any) {
  const [ok, copied] = useState(false)
  const value = String(children).replace(/\n$/, '')
  return (
    <div className="sampleCode">
      <div>
        <strong>{lang === 'latex' || lang === 'tex' ? 'LaTeX' : lang || t('Código', 'Code')}</strong>
        <Btn
          icon={ok ? Check : Copy}
          size={13}
          onClick={async () => {
            await navigator.clipboard.writeText(value)
            copied(true)
            setTimeout(() => copied(false), 1800)
          }}
        >
          {ok ? t('Copiado', 'Copied') : t('Copiar', 'Copy')}
        </Btn>
      </div>
      <pre>
        <code>{value}</code>
      </pre>
    </div>
  )
}
export const Answer = React.memo(
  FormattedAnswer,
  (x: any, y: any) =>
    x.value === y.value &&
    x.id === y.id &&
    x.a.p === y.a.p &&
    x.a.files === y.a.files &&
    x.a.lang === y.a.lang,
)
function markup(raw: string) {
  // Protect fenced and inline code while normalizing common math delimiters.
  return raw.replace(
    /\x60{3}[\s\S]*?(?:\x60{3}|$)|\x60[^\n\x60]*\x60|\\\[([\s\S]*?)\\\]|\\\((.+?)\\\)/g,
    (m, block, expr) =>
      block !== undefined ? '\n\n$$\n' + block + '\n$$\n\n' : expr !== undefined ? '$' + expr + '$' : m,
  )
}
function FormattedAnswer({ a, value, id }: any) {
  const { p, t } = a
  const [checks, set] = usePref<Record<string, boolean>>(p + '.checks.' + id, {})
  const list = Array.from(String(value).matchAll(/^\s*[-*+] \[([ xX])\]\s+(.+)$/gm))
  const body = useMemo(() => markup(String(value || '')), [value])
  const components: any = {
    img: ({ alt }) => <span>{alt}</span>,
    a: ({ href, children }) =>
      /^https?:\/\//i.test(href || '') ? (
        <a href={href} target="_blank" rel="noopener noreferrer">
          {children}
        </a>
      ) : (
        <span>{children}</span>
      ),
    table: ({ children }) => (
      <div className="answerTable">
        <table>{children}</table>
      </div>
    ),
    pre: ({ children }) => {
      const code = React.Children.toArray(children)[0] as any
      if (!code?.props) return <pre>{children}</pre>
      return (
        <Snippet t={t} lang={code.props.className?.replace('language-', '')}>
          {code.props.children}
        </Snippet>
      )
    },
    code: ({ children }) => {
      const name = String(children)
      const n = a.files.find((f) => f.name === name)?.name
      return n ? (
        <button className="jumpFile" onClick={() => a.go(n)}>
          <FileText size={12} />
          {name}
        </button>
      ) : (
        <code>{children}</code>
      )
    },
    input: ({ checked, node }) => {
      const key = node?.position?.start?.offset
      if (key == null) return <input type="checkbox" readOnly checked={!!checked} />
      return (
        <input
          type="checkbox"
          checked={checks[key] ?? !!checked}
          onChange={(e) => set((old) => ({ ...old, [key]: e.target.checked }))}
        />
      )
    },
    li: ({ children, className, node }) => {
      if (className !== 'task-list-item') return <li>{children}</li>
      const offset = node.position.start.offset,
        done = checks[offset] ?? /\[[xX]\]/.test(body.slice(offset, offset + 6))
      return (
        <li className={'todo ' + (done ? 'done' : '')}>
          <input
            aria-label={t('Concluir item', 'Complete task')}
            type="checkbox"
            checked={done}
            onChange={(e) => set({ ...checks, [offset]: e.target.checked })}
          />
          <div>{React.Children.toArray(children).filter((c: any) => c?.props?.type !== 'checkbox')}</div>
        </li>
      )
    },
  }
  return (
    <div className="answer formatted">
      <Markdown
        skipHtml
        remarkPlugins={[gfm, math]}
        rehypePlugins={[
          [katex, { trust: false, strict: false, throwOnError: false, maxExpand: 500, maxSize: 12 }],
        ]}
        components={components}
      >
        {body}
      </Markdown>
      {list.length > 0 && (
        <Btn
          className="border"
          icon={ListPlus}
          onClick={() => {
            const k = 'lume.' + p + '.tasks',
              old = JSON.parse(localStorage.getItem(k) || '[]')
            const added = Array.from(body.matchAll(/^[-*+] \[([ xX])\]\s+(.+)$/gm))
              .map((m) => ({ text: m[2], done: checks[m.index!] ?? m[1] !== ' ' }))
              .filter((item) => !old.some((o) => o.text === item.text))
            localStorage.setItem(k, JSON.stringify([...old, ...added]))
            a.modal('review')
          }}
        >
          {t('Adicionar à revisão', 'Add to review')}
        </Btn>
      )}
    </div>
  )
}
