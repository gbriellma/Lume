import {
  Bold,
  Italic,
  Undo2,
  Redo2,
  ExternalLink,
  Underline,
  List,
  ListOrdered,
  ArrowUp,
  ArrowDown,
  Sparkles,
  Settings2,
  Plus,
} from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { EditorState, TextSelection, Selection } from 'prosemirror-state'
import { EditorView } from 'prosemirror-view'
import { history, undo, redo } from 'prosemirror-history'
import { keymap } from 'prosemirror-keymap'
import { baseKeymap, toggleMark } from 'prosemirror-commands'
import { Fragment } from 'prosemirror-model'
import {
  schema,
  readDocument,
  blockTex,
  inline,
  sourceOffset,
  serialize,
  parseBody,
  headingKinds,
} from './latexDocument'
import { Btn } from '../shared/controls'
import { InsertBlock } from './WriterTools'
import { InlineAI } from '../assistant/InlineAI'
import { relative } from '../shared/roots'
import 'prosemirror-view/style/prosemirror.css'
import './writer.css'

import { metadata, MetaDialog } from './Metadata'
import { el, preview } from './preview'
import { EditToken } from './TokenEditor'
export function Writer({ a }: any) {
  const host = useRef<HTMLDivElement>(null),
    ref = useRef(a),
    engine = useRef<any>(null)
  ref.current = a
  const { active, t } = a
  const [inserting, showInsert] = useState(false)
  const [head, setHead] = useState(''),
    [meta, configure] = useState(false),
    [item, open] = useState<any>(),
    [kind, select] = useState('paragraph')
  useLayoutEffect(() => {
    const parts = readDocument(a.texts[active])
    setHead(parts.prefix)
    const source = () => parts.prefix + serialize(v.state.doc) + parts.suffix
    function tokenView(node, view, getPos) {
      const block = node.type.name === 'asset',
        tex = node.attrs.tex
      const dom = el(block ? 'div' : 'span', block ? 'writerAsset' : 'inlineObject')
      if (/^\\begin\{enumerate\}/.test(tex)) dom.classList.add('startNumbered')
      dom.title = t('Clique para editar', 'Click to edit')
      dom.contentEditable = 'false'
      preview(dom, tex, ref.current, block)
      dom.onclick = (e) => {
        e.preventDefault()
        const pos = getPos()
        if (pos == null) return
        const include = tex.match(/^\\(?:input|include)\{([^}]+)\}/)
        if (include && !e.altKey) {
          const n = relative(ref.current.main, include[1].replace(/\.tex$/i, '') + '.tex')
          if (Object.hasOwn(ref.current.texts, n)) return ref.current.go(n)
        }
        open({
          tex,
          pos,
          save: (value) => {
            const current = v.state.doc.nodeAt(pos)
            if (!current || current.attrs.tex !== tex)
              return a.toast(t('Elemento alterado', 'Element changed'))
            v.dispatch(v.state.tr.setNodeMarkup(pos, undefined, { ...current.attrs, tex: value }))
          },
        })
      }
      return { dom, ignoreMutation: () => true }
    }
    function enter(state, dispatch) {
      const { $from, empty } = state.selection
      const node = $from.parent
      if (!empty || !node.isTextblock) return false
      const tr = state.tr
      if (node.attrs.kind === 'item') {
        const next = $from.node(0).maybeChild($from.index(0) + 1)
        if (!node.content.size && /^\\end\{(?:itemize|enumerate)\}/.test(next?.attrs.tex || '')) {
          const start = $from.before()
          const prev = $from.node(0).maybeChild($from.index(0) - 1)
          const only = /^\\begin\{(?:itemize|enumerate)\}/.test(prev?.attrs.tex || '')
          const at = only ? start - prev.nodeSize : start
          tr.replaceWith(at, start + node.nodeSize + next.nodeSize, [
            ...(only ? [] : [next]),
            schema.node('paragraph'),
          ])
          tr.setSelection(TextSelection.create(tr.doc, at + (only ? 0 : next.nodeSize) + 1))
        } else
          tr.split($from.pos, 1, [
            {
              type: schema.nodes.paragraph,
              attrs: { kind: 'item', ordered: node.attrs.ordered, prefix: '\\item ', separator: '\n' },
            },
          ])
      } else tr.split($from.pos, 1, [{ type: schema.nodes.paragraph }])
      dispatch(tr.scrollIntoView())
      return true
    }
    function state(doc) {
      return EditorState.create({
        schema,
        doc,
        plugins: [
          history(),
          keymap({
            Enter: enter,
            'Mod-z': undo,
            'Mod-y': redo,
            'Mod-Shift-z': redo,
            'Mod-b': toggleMark(schema.marks.bold),
            'Mod-i': toggleMark(schema.marks.italic),
            'Mod-u': toggleMark(schema.marks.underline),
          }),
          keymap(baseKeymap),
        ],
      })
    }
    function location(doc, pos) {
      let line = parts.prefix.split('\n').length,
        total = parts.prefix.length,
        offset = 0
      for (let i = 0; i < doc.childCount; i++) {
        const n = doc.child(i)
        const sep = i ? n.attrs.separator : ''
        line += sep.split('\n').length - 1
        total += sep.length
        if (pos < offset + n.nodeSize) return { line, total, offset, node: n }
        const code = blockTex(n)
        line += code.split('\n').length - 1
        total += code.length
        offset += n.nodeSize
      }
      return { line, total, offset, node: null }
    }
    function cursor() {
      const { selection: s, doc } = v.state
      const { line, total, node } = location(doc, s.from)
      const block = node ? blockTex(node) : ''
      const idx = s.$from.parent.isTextblock ? sourceOffset(node, s.$from.parentOffset, false) : 0
      const from = total + idx
      const end = s.empty ? null : location(doc, s.to)
      const to = s.empty
        ? from
        : s.$to.parent.isTextblock
          ? end.total + sourceOffset(end.node, s.$to.parentOffset, true)
          : s.$from.parent.isTextblock
            ? end.total
            : total + block.length
      const text = s.empty ? '' : source().slice(from, to)
      const lines = block.slice(0, idx).split('\n')
      select(s.$from.parent.attrs.kind || 'paragraph')
      ref.current.cursor({ line: line + lines.length - 1, col: lines.at(-1).length + 1, from, to, text })
    }
    const v = new EditorView(host.current!, {
      state: state(parts.doc),
      attributes: { 'aria-label': t('Editor visual', 'Visual editor'), spellcheck: 'true' },
      nodeViews: { asset: tokenView, latex: tokenView },
      handlePaste(view, event) {
        const s = event.clipboardData?.getData('text/plain')
        if (!s) return false
        const lines = s.replace(/\r\n?/g, '\n').split(/\n{2,}/)
        const tr = view.state.tr.insertText(lines[0].replace(/\n/g, ' '))
        for (const line of lines.slice(1)) {
          if (!tr.selection.$from.parent.isTextblock) {
            tr.insertText(' ' + line)
            continue
          }
          tr.split(tr.selection.from, 1, [{ type: schema.nodes.paragraph }])
          if (line) tr.insertText(line.replace(/\n/g, ' '))
        }
        view.dispatch(tr.scrollIntoView())
        return true
      },
      dispatchTransaction(tr) {
        v.updateState(v.state.apply(tr))
        if (tr.docChanged) ref.current.edit(active, source())
        if (tr.selectionSet || tr.docChanged) cursor()
      },
    })
    function command(fn) {
      fn(v.state, v.dispatch, v)
      v.focus()
    }
    function insert(tex) {
      const nodes = parseBody(tex.trim())
      const tr = v.state.tr
      if (
        !tex.includes('\n') &&
        !/^\\begin|^\\(?:section|subsection|chapter)\b/.test(tex) &&
        v.state.selection.$from.parent.isTextblock
      ) {
        tr.replaceWith(tr.selection.from, tr.selection.to, inline(tex))
      } else {
        const near = tr.selection.$from
        const at = near.depth ? near.after(1) : near.pos
        const arr = []
        nodes.forEach((n) =>
          arr.push(n.type.create({ ...n.attrs, separator: n.attrs.separator || '\n\n' }, n.content)),
        )
        tr.insert(at, arr)
      }
      v.dispatch(tr.scrollIntoView())
      v.focus()
    }
    function move(direction) {
      const d = v.state.doc,
        start = v.state.selection.$from.index(0)
      let i = start
      const blocks = []
      d.forEach((n) => blocks.push(n))
      while (i >= 0 && !headingKinds.includes(blocks[i]?.attrs.kind)) i--
      if (i < 0) return a.toast(t('Selecione uma seção', 'Select a section'))
      const rank = headingKinds.indexOf(blocks[i].attrs.kind)
      const boundaries = blocks.flatMap((n, k) => {
        const x = headingKinds.indexOf(n.attrs.kind)
        return x >= 0 && x <= rank ? [k] : []
      })
      const h = boundaries.indexOf(i),
        j = boundaries[h + direction]
      if (j == null || blocks[i].attrs.kind !== blocks[j].attrs.kind)
        return a.toast(t('Não há seção vizinha do mesmo nível', 'No adjacent section at this level'))
      const first = Math.min(i, j),
        mid = Math.max(i, j),
        last = boundaries[Math.max(h, h + direction) + 1] ?? blocks.length
      const changed = [
        ...blocks.slice(0, first),
        ...blocks.slice(mid, last),
        ...blocks.slice(first, mid),
        ...blocks.slice(last),
      ]
      const content = Fragment.fromArray(
        changed.map((n, k) =>
          k && (!n.attrs.separator || headingKinds.includes(n.attrs.kind))
            ? n.type.create({ ...n.attrs, separator: '\n\n' }, n.content)
            : n,
        ),
      )
      const tr = v.state.tr.replaceWith(0, d.content.size, content)
      const idx = direction > 0 ? first + last - mid : first,
        anchor = changed.slice(0, idx).reduce((acc, n) => acc + n.nodeSize, 0) + 1
      v.dispatch(tr.setSelection(TextSelection.create(tr.doc, anchor)).scrollIntoView())
      v.focus()
    }
    function transform(kind) {
      const s = v.state.selection.$from
      if (!s.parent.isTextblock) return
      const tr = v.state.tr.setNodeMarkup(s.before(), undefined, {
        kind,
        separator: s.parent.attrs.separator,
      })
      v.dispatch(tr)
      v.focus()
    }
    function jump(line) {
      let pos = 0,
        row = parts.prefix.split('\n').length
      v.state.doc.forEach((node, offset, index) => {
        if (index) row += node.attrs.separator.split('\n').length - 1
        if (row <= line) pos = offset
        row += blockTex(node).split('\n').length - 1
      })
      const tr = v.state.tr.setSelection(Selection.near(v.state.doc.resolve(pos)))
      v.dispatch(tr.scrollIntoView())
      v.focus()
    }
    engine.current = a.writer.current = {
      insert,
      move,
      transform,
      jump,
      undo: () => command(undo),
      redo: () => command(redo),
      format: (k) => command(toggleMark(schema.marks[k])),
      metadata: (s) => {
        parts.prefix = s
        setHead(s)
        ref.current.edit(active, source())
      },
      sync: (s) => {
        if (source() === s.replace(/\r\n/g, '\n')) return
        const next = readDocument(s)
        Object.assign(parts, next)
        setHead(parts.prefix)
        v.updateState(state(next.doc))
        cursor()
      },
      drop: (x, y) => {
        const pos = v.posAtCoords({ left: x, top: y })?.pos
        if (pos != null) v.dispatch(v.state.tr.setSelection(Selection.near(v.state.doc.resolve(pos))))
      },
    }
    cursor()
    return () => {
      a.writer.current = null
      engine.current = null
      v.destroy()
    }
  }, [active])
  useLayoutEffect(() => engine.current?.sync(a.texts[active]), [a.texts[active]])
  const fields = metadata(head)
  const choices = {
    paragraph: t('Texto', 'Text'),
    chapter: t('Capítulo', 'Chapter'),
    section: t('Seção', 'Section'),
    subsection: t('Subseção', 'Subsection'),
    subsubsection: t('Subseção 2', 'Subsection 2'),
  }
  const title = fields.find((f) => f.name === 'title' || f.name === 'titulo')
  const author = fields
    .filter((f) => ['author', 'autor', 'instituicao', 'affil', 'institute', 'affiliation'].includes(f.name))
    .map((f) => f.value)
    .join(' · ')
  return (
    <div className="writer col">
      <div
        className="writerTools row"
        onMouseDown={(e) => {
          if ((e.target as HTMLElement).closest('button')) e.preventDefault()
        }}
      >
        <select
          aria-label={t('Estilo', 'Style')}
          value={kind}
          onChange={(e) => engine.current.transform(e.target.value)}
        >
          {Object.entries(choices).map(([k, s]: any) => (
            <option key={k} value={k}>
              {s}
            </option>
          ))}
        </select>
        <Btn
          icon={Plus}
          label={t('Inserir no documento', 'Insert into document')}
          onClick={() => showInsert(true)}
        />
        {a.secondary && (
          <>
            <Btn label={t('Desfazer', 'Undo')} icon={Undo2} onClick={() => engine.current.undo()} />
            <Btn label={t('Refazer', 'Redo')} icon={Redo2} onClick={() => engine.current.redo()} />
            <Btn label={t('Negrito', 'Bold')} icon={Bold} onClick={() => engine.current.format('bold')} />
            <Btn
              label={t('Itálico', 'Italic')}
              icon={Italic}
              onClick={() => engine.current.format('italic')}
            />
          </>
        )}
        <Btn
          label={t('Sublinhar', 'Underline')}
          icon={Underline}
          onClick={() => engine.current.format('underline')}
        />
        {['itemize', 'enumerate'].map((env, i) => (
          <Btn
            key={env}
            icon={i ? ListOrdered : List}
            label={env}
            onClick={() =>
              engine.current.insert(
                '\\begin{' +
                  env +
                  '}\n\\item ' +
                  t('Primeiro item', 'First item') +
                  '\n\\item ' +
                  t('Segundo item', 'Second item') +
                  '\n\\end{' +
                  env +
                  '}',
              )
            }
          />
        ))}
        <i />
        {[-1, 1].map((dir) => (
          <Btn
            key={dir}
            label={dir < 0 ? t('Subir seção', 'Move section up') : t('Descer seção', 'Move section down')}
            icon={dir < 0 ? ArrowUp : ArrowDown}
            onClick={() => engine.current.move(dir)}
          />
        ))}
        {head.includes('document') && (
          <Btn
            icon={Settings2}
            label={t('Título e autores', 'Title and authors')}
            onClick={() => configure(true)}
          />
        )}
        <span className="grow" />
        <InlineAI a={a} />
        {!a.secondary && (
          <Btn
            className="desktop"
            label={t('Separar editor visual', 'Detach visual editor')}
            icon={ExternalLink}
            onClick={() => a.windows.open('visual')}
          />
        )}
        <Btn
          icon={Sparkles}
          className="purple"
          label={t('Editar com IA', 'Edit with AI')}
          onClick={() =>
            a.assist(
              t(
                'Proponha melhorias de clareza preservando os dados.',
                'Propose clarity improvements preserving the data.',
              ),
            )
          }
        />
      </div>
      <div className="writeScroller">
        <article style={{ fontSize: a.font + 3 }}>
          {title && (
            <button className="metaHead" onClick={() => configure(true)}>
              <strong>{title.value.replace(/\\\\\s*/g, ' ')}</strong>
              <span>{author.replace(/\\\\/g, ' · ')}</span>
            </button>
          )}
          <div ref={host} />
        </article>
      </div>
      {inserting && (
        <InsertBlock a={a} close={() => showInsert(false)} insert={(s) => engine.current.insert(s)} />
      )}
      {meta && (
        <MetaDialog
          head={head}
          save={(s) => engine.current.metadata(s)}
          a={a}
          close={() => configure(false)}
        />
      )}
      {item && <EditToken key={item.pos} item={item} a={a} close={() => open(null)} />}
    </div>
  )
}
