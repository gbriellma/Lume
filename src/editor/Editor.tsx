import { useLayoutEffect, useRef } from 'react'
import { basicSetup } from 'codemirror'
import { EditorState, Prec } from '@codemirror/state'
import { EditorView, keymap, hoverTooltip, Decoration, ViewPlugin, WidgetType } from '@codemirror/view'
import { indentWithTab, undo, redo } from '@codemirror/commands'
import {
  StreamLanguage,
  syntaxHighlighting,
  HighlightStyle,
  foldService,
  indentService,
} from '@codemirror/language'
import { tags } from '@lezer/highlight'
import { autocompletion, snippetCompletion } from '@codemirror/autocomplete'
import { linter } from '@codemirror/lint'
import { vim } from '@replit/codemirror-vim'
import { emacs } from '@replit/codemirror-emacs'
import { cpp } from '@codemirror/lang-cpp'
import { python } from '@codemirror/lang-python'
import { json } from '@codemirror/lang-json'
import { javascript } from '@codemirror/lang-javascript'
import { markdown } from '@codemirror/lang-markdown'
import { octave } from '@codemirror/legacy-modes/mode/octave'
import { r } from '@codemirror/legacy-modes/mode/r'
import { yaml } from '@codemirror/legacy-modes/mode/yaml'
import katex from 'katex'
import { Btn } from '../shared/controls'
import {
  Bold,
  Italic,
  Sigma,
  ImagePlus,
  Table2,
  Undo2,
  Redo2,
  CodeXml,
  Text,
  Ellipsis,
  BookOpen,
} from 'lucide-react'
const tex = StreamLanguage.define({
  startState: () => ({ group: '', math: false }),
  token(s, state) {
    if (s.eatSpace()) return null
    if (s.eat('%')) {
      s.skipToEnd()
      return 'comment'
    }
    if (s.match(/\\(?:[a-zA-Z@]+\*?|.)/)) {
      state.group =
        /^(usepackage|begin|end|documentclass|bibliography|label|ref|cite|includegraphics|input|include|eqref)/.test(
          s.current().slice(1),
        )
          ? 'string'
          : ''
      return 'keyword'
    }
    if (s.match(/\[[^\]]*\]/)) return 'attributeName'
    if (s.eat('$')) {
      state.math = !state.math
      return 'operator'
    }
    if (s.eat('{')) return 'bracket'
    if (s.eat('}')) {
      state.group = ''
      return 'bracket'
    }
    if (s.match(/^[^\\%{}\[\]$]+/)) return state.math ? 'number' : state.group || null
    s.next()
    return null
  },
  languageData: { commentTokens: { line: '%' } },
})
const style = HighlightStyle.define([
  { tag: tags.keyword, color: 'var(--cmd)', fontWeight: '500' },
  { tag: tags.comment, color: 'var(--green)', fontStyle: 'italic' },
  { tag: tags.string, color: 'var(--str)' },
  { tag: [tags.number, tags.attributeName, tags.operator], color: 'var(--opt)' },
  { tag: tags.bracket, color: 'var(--bracket)' },
])
const envs =
  'abstract document equation equation* align align* gather matrix bmatrix cases itemize enumerate figure subfigure table tabular longtable minipage center flushleft quote tikzpicture verbatim listing algorithm proof theorem frame'.split(
    ' ',
  )
const packages =
  'amsmath amssymb amsfonts amsthm graphicx geometry hyperref xcolor booktabs longtable tabularx multirow siunitx babel inputenc fontenc lmodern natbib biblatex caption subcaption cleveref tikz pgfplots listings microtype float url enumitem setspace fancyhdr multicol algorithm algorithmic abntex2cite'.split(
    ' ',
  )
const commands =
  'documentclass usepackage title author date thanks maketitle begin end part chapter section subsection subsubsection paragraph textbf textit emph underline texttt textsc footnote cite citep citet ref label eqref autoref url href include input includegraphics caption centering item hline toprule midrule bottomrule bibliography bibliographystyle addbibresource printbibliography newcommand renewcommand newpage clearpage linebreak tableofcontents listoffigures vspace hspace noindent frac sqrt sum prod int lim sin cos exp log alpha beta gamma delta theta sigma lambda pi omega left right mathrm mathbf mathcal text times infty partial nabla cdot'.split(
    ' ',
  )
function latexSupport(ref: any) {
  return [
    tex,
    syntaxHighlighting(style),
    foldService.of((state, from, to) => {
      const start = state.doc.lineAt(from),
        m = start.text.match(/\\begin\{(.+?)\}|\\((?:sub)*section|chapter)\*?\{/)
      if (!m) return null
      for (let i = start.number + 1; i <= state.doc.lines; i++) {
        const line = state.doc.line(i)
        if (
          m[1]
            ? line.text.includes('\\end{' + m[1] + '}')
            : line.text.includes('\\' + m[2] + '{') || line.text.includes('\\end{document}')
        )
          return line.from > to + 1 ? { from: to, to: line.from - 1 } : null
      }
      return null
    }),
    indentService.of((ctx, pos) => {
      const n = ctx.state.doc.lineAt(pos).number
      if (n < 2) return 0
      const prev = ctx.state.doc.line(n - 1).text
      return Math.max(
        0,
        prev.search(/\S/) +
          (/\\begin\{(?!document)/.test(prev) ? 2 : 0) -
          (/^\s*\\end/.test(ctx.state.doc.line(n).text) ? 2 : 0),
      )
    }),
    autocompletion({
      override: [
        (ctx) => {
          const a = ref.current
          const br = ctx.matchBefore(/\\[\w*]+(?:\[[^\]]*\])?\{[^{}]*$/)
          if (br) {
            const from = br.from + Math.max(br.text.lastIndexOf('{'), br.text.lastIndexOf(',')) + 1
            const opts = br.text.match(/^\\(?:begin|end)/)
              ? envs
              : br.text.startsWith('\\usepackage')
                ? packages
                : br.text.includes('cite')
                  ? a.refs.map((r) => r.key)
                  : br.text.includes('ref')
                    ? a.labels
                    : /^\\(?:include|input)/.test(br.text)
                      ? a.files.map((f) => f.name)
                      : []
            if (opts.length) return { from, options: opts.map((label) => ({ label, type: 'constant' })) }
          }
          const m = ctx.matchBefore(/\\\w*$/)
          if (!m && !ctx.explicit) return null
          return {
            from: m?.from ?? ctx.pos,
            options: [...commands, ...a.commands.map((x) => x.command)]
              .map((label) => ({ label: '\\' + label, type: 'function' }))
              .concat(
                a.snippets
                  .split('\n')
                  .filter((l) => l.includes('='))
                  .map((l) => {
                    let [label, ...body] = l.split('=')
                    return snippetCompletion(body.join('=').replaceAll('\\n', '\n'), {
                      label: '\\' + label,
                      type: 'snippet',
                    })
                  }) as any,
              ),
          }
        },
      ],
    }),
    linter((view) =>
      ref.current.issues
        .filter((x) => x.name === ref.current.active && x.line && x.line <= view.state.doc.lines)
        .map((x) => {
          const l = view.state.doc.line(x.line)
          return { from: l.from, to: l.to, message: x.msg, severity: x.info ? 'info' : 'warning' }
        }),
    ),
    hoverTooltip((v, pos) => {
      const a = ref.current,
        line = v.state.doc.lineAt(pos)
      for (const m of line.text.matchAll(
        /\$([^$]+)\$|\\(?:cite\w*|includegraphics|ref|eqref)(?:\[.*?\])?\{([^}]+)\}|\{([^}]+\.(?:png|jpg|webp|svg))\}/g,
      )) {
        const start = line.from + m.index!
        if (pos < start || pos > start + m[0].length) continue
        return {
          pos: start,
          end: start + m[0].length,
          create() {
            const dom = document.createElement('div')
            dom.className = 'hoverBox'
            if (m[1]) katex.render(m[1], dom, { throwOnError: false })
            else if (m[3] || m[0].includes('graphics')) {
              const img = new Image()
              img.src = a.src(m[3] || m[2])
              dom.append(img)
            } else {
              const r = a.refs.find((r) => r.key === m[2])
              dom.textContent = r ? [r.title, r.author, r.year].join(' • ') : m[2]
            }
            return { dom }
          },
        }
      }
      return null
    }),
  ]
}
class Formula extends WidgetType {
  constructor(readonly formula: string) {
    super()
  }
  toDOM() {
    const el = document.createElement('span')
    katex.render(this.formula, el, { throwOnError: false })
    return el
  }
}
function decorate(v: EditorView) {
  const parts: any[] = [],
    sel = v.state.selection.main
  for (const { from, to } of v.visibleRanges) {
    for (let p = from; p <= to;) {
      const l = v.state.doc.lineAt(p)
      p = l.to + 1
      const isBeforeTitleBreak = /^\\title\{[^{}]+\\\\\s*$/.test(l.text)
      const isAfterTitleBreak =
        l.number > 1 &&
        /^\\title\{[^{}]+\\\\\s*$/.test(v.state.doc.line(l.number - 1).text) &&
        l.text.endsWith('}')
      if (isBeforeTitleBreak || isAfterTitleBreak) {
        parts.push(Decoration.line({ class: 'fmt-title' }).range(l.from))
        if (sel.from > l.to || sel.to < l.from) {
          if (isBeforeTitleBreak) {
            parts.push(Decoration.replace({}).range(l.from, l.from + 7))
            parts.push(Decoration.replace({}).range(l.to - 2, l.to))
          } else {
            const spaces = l.text.search(/\S/)
            if (spaces > 0) parts.push(Decoration.replace({}).range(l.from, l.from + spaces))
            parts.push(Decoration.replace({}).range(l.to - 1, l.to))
          }
        }
      }
      if (/^\s*(%|\\(?:usepackage|begin|end|documentclass|input|bibliography|label|maketitle))/.test(l.text))
        parts.push(Decoration.line({ class: 'raw' }).range(l.from))
      for (const m of l.text.matchAll(
        /\\(title|author|chapter|(?:sub)*section|textbf|textit|emph|underline)\*?\{([^{}]+)\}|\$([^$]+)\$/g,
      )) {
        const start = l.from + m.index!,
          end = start + m[0].length
        if (m[1]) parts.push(Decoration.mark({ class: 'fmt-' + m[1] }).range(start, end))
        if (sel.from <= end && sel.to >= start) continue
        if (m[3]) parts.push(Decoration.replace({ widget: new Formula(m[3]) }).range(start, end))
        else {
          parts.push(Decoration.replace({}).range(start, start + m[0].indexOf('{') + 1))
          parts.push(Decoration.replace({}).range(end - 1, end))
        }
      }
    }
  }
  return Decoration.set(parts, true)
}
const visualPlugin = ViewPlugin.fromClass(
  class {
    decorations: any
    constructor(v) {
      this.decorations = decorate(v)
    }
    update(u) {
      if (u.docChanged || u.selectionSet || u.viewportChanged) this.decorations = decorate(u.view)
    }
  },
  { decorations: (v) => v.decorations },
)
export function Code({ a }: any) {
  const ref = useRef(a),
    host = useRef<HTMLDivElement>(null),
    positions = useRef(new Map())
  ref.current = a
  useLayoutEffect(() => {
    const n = a.active,
      x = n.split('.').pop()?.toLowerCase()
    const other: any = {
      py: python,
      c: cpp,
      h: cpp,
      cpp,
      json,
      ipynb: json,
      md: markdown,
      js: javascript,
      ts: javascript,
      m: () => StreamLanguage.define(octave),
      r: () => StreamLanguage.define(r),
      yml: () => StreamLanguage.define(yaml),
      yaml: () => StreamLanguage.define(yaml),
    }
    const mode = Object.hasOwn(other, x) ? other[x]() : latexSupport(ref)
    const read = () => {
      const r = view.state.selection.main,
        line = view.state.doc.lineAt(r.head)
      if (ref.current.windows.frames.visual?.win.document.hasFocus()) return
      ref.current.cursor({
        line: line.number,
        col: r.head - line.from + 1,
        from: r.from,
        to: r.to,
        text: view.state.sliceDoc(r.from, r.to),
      })
    }
    const view = new EditorView({
      parent: host.current!,
      doc: a.texts[n] || '',
      extensions: [
        a.keys === 'Vim' ? vim() : a.keys === 'Emacs' ? emacs() : [],
        basicSetup,
        EditorState.tabSize.of(2),
        mode,
        a.visual ? visualPlugin : [],
        EditorView.lineWrapping,
        keymap.of([indentWithTab]),
        EditorView.contentAttributes.of({ 'aria-label': n }),
        Prec.highest(
          keymap.of([
            {
              key: 'F12',
              run: (v) => {
                const w = v.state.wordAt(v.state.selection.main.head)
                if (w) {
                  const found = ref.current.commands.find((c) => c.command === v.state.sliceDoc(w.from, w.to))
                  if (found) ref.current.go(found.name, found.line)
                }
                return true
              },
            },
          ]),
        ),
        EditorView.domEventHandlers({
          dblclick: (e) => {
            if (e.ctrlKey || e.metaKey) {
              ref.current.forward()
              return true
            }
            return false
          },
          keydown: (e) => {
            if (e.key === ' ' && e.altKey) {
              e.preventDefault()
              ref.current.assist('Continue o texto a partir do trecho selecionado.')
              return true
            }
            return false
          },
        }),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            const s = update.state.doc.toString()
            if (s !== ref.current.texts[n]?.replaceAll('\r\n', '\n')) ref.current.edit(n, s)
          }
          if (update.selectionSet || update.docChanged) read()
        }),
      ],
    })
    a.view.current = view
    const pos = positions.current.get(n)
    if (pos) {
      view.dispatch({ selection: { anchor: Math.min(pos.head, view.state.doc.length) } })
      view.scrollDOM.scrollTop = pos.top
    }
    read()
    return () => {
      positions.current.set(n, { top: view.scrollDOM.scrollTop, head: view.state.selection.main.head })
      view.destroy()
      a.view.current = null
    }
  }, [a.active, a.keys, a.snippets, a.visual])
  useLayoutEffect(() => {
    const view = a.view.current,
      val = (a.texts[a.active] ?? '').replaceAll('\r\n', '\n')
    if (view && val !== view.state.doc.toString())
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: val } })
  }, [a.texts[a.active]])
  return (
    <div className="editorBody">
      <div
        ref={host}
        className={'codehost ' + (a.visual ? 'visual' : '')}
        style={{ '--fontSize': a.font + 'px' } as any}
      />
      {a.minimap && !a.visual && <MapView a={a} />}
      {a.pos.text && (
        <Btn
          className="askSelection"
          label={a.t('Editar seleção com IA', 'Edit selection with AI')}
          onClick={() =>
            a.assist(
              a.t(
                'Proponha uma edição do trecho selecionado para melhorar a clareza.',
                'Propose a clearer rewrite of the selection.',
              ),
            )
          }
        >
          {a.t('Editar com IA', 'Edit with AI')}
        </Btn>
      )}
    </div>
  )
}
function MapView({ a }: any) {
  const ref = useRef<HTMLCanvasElement>(null)
  const lines = a.texts[a.active].split('\n')
  useLayoutEffect(() => {
    const el = ref.current!,
      g = el.getContext('2d')!,
      palette = getComputedStyle(document.body)
    el.height = Math.min(lines.length * 4 + 10, 3000)
    el.width = 116
    const height = (el.height - 10) / lines.length
    const stride = Math.max(1, Math.floor(1 / height))
    for (let i = 0; i < lines.length; i += stride) {
      const s = lines[i].slice(0, 100)
      const y = i * height + 5
      g.fillStyle = palette.getPropertyValue(
        i === a.pos.line - 1
          ? '--accent'
          : /^\s*\\/.test(s)
            ? '--cmd'
            : s.includes('%')
              ? '--green'
              : '--dim',
      )
      for (const m of s.matchAll(/\S+/g)) g.fillRect(m.index! + 6, y, m[0].length, Math.max(1, height * 0.55))
    }
    g.fillStyle = palette.getPropertyValue('--accent')
    g.globalAlpha = 0.18
    g.fillRect(0, (a.pos.line - 1) * height, 116, Math.max(10, height * 7))
  }, [a.active, a.pos.line, a.texts, a.theme])
  return (
    <canvas
      className="minimap"
      ref={ref}
      onPointerDown={(e) => {
        const r = e.currentTarget.getBoundingClientRect()
        a.go(a.active, Math.max(1, Math.round(((e.clientY - r.top) / r.height) * lines.length)))
      }}
    />
  )
}
import { InlineAI } from '../assistant/InlineAI'
export function Toolbar({ a }: any) {
  const { t, visual, setVisual, wrap, modal } = a
  return (
    <div className="bar editorTools">
      <div className="seg">
        <Btn icon={CodeXml} size={15} active={!visual} onClick={() => setVisual(false)}>
          {t('Código', 'Code')}
        </Btn>
        {/\.(csv|tsv)$/i.test(a.active) ? (
          <Btn icon={Table2} size={15} onClick={() => modal('data')}>
            {t('Dados', 'Data')}
          </Btn>
        ) : (
          /\.tex$/i.test(a.active) && (
            <>
              <Btn icon={Text} size={15} active={visual === true} onClick={() => setVisual(true)}>
                Visual
              </Btn>
              <Btn
                label={t('Modo híbrido', 'Hybrid mode')}
                icon={CodeXml}
                size={15}
                active={visual === 'hybrid'}
                onClick={() => setVisual('hybrid')}
              />
            </>
          )
        )}
      </div>
      <i />
      <Btn
        label={t('Desfazer', 'Undo')}
        icon={Undo2}
        onClick={() => (a.writer.current ? a.writer.current.undo() : undo(a.view.current))}
      />
      <Btn
        label={t('Refazer', 'Redo')}
        icon={Redo2}
        onClick={() => (a.writer.current ? a.writer.current.redo() : redo(a.view.current))}
      />
      <i />
      <Btn label={t('Negrito', 'Bold')} icon={Bold} onClick={() => wrap('textbf')} />
      <Btn label={t('Itálico', 'Italic')} icon={Italic} onClick={() => wrap('textit')} />
      <Btn icon={Sigma} label={t('Equação', 'Equation')} onClick={() => modal('math')} />
      <Btn icon={Table2} label={t('Tabela', 'Table')} onClick={() => modal('table')} />
      <Btn icon={ImagePlus} label={t('Figura', 'Figure')} onClick={() => a.figure()} />
      <Btn icon={BookOpen} label={t('Citar', 'Cite')} onClick={() => modal('bib')} />
      <span className="grow" />
      {visual !== true && <InlineAI a={a} />}
      <Btn icon={Ellipsis} label={t('Comandos', 'Commands')} onClick={() => modal('commands')} />
    </div>
  )
}
