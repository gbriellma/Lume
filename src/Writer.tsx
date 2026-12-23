import React, { useLayoutEffect, useRef, useState } from 'react'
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
  groupEnd,
  argsOf,
  headingKinds,
} from './latexDocument'
import { Btn, Modal, leaf, parent, isImg } from './shared'
import { Bold, Italic, Undo2, Redo2, ExternalLink } from 'lucide-react'
import { InsertBlock, TableTools } from './WriterTools'
import { InlineAI } from './InlineAI'
import { relative } from './roots'
import {
  Underline,
  List,
  ListOrdered,
  ArrowUp,
  ArrowDown,
  Sparkles,
  Braces,
  Settings2,
  Plus,
  Check,
  CodeXml,
  PenLine,
} from 'lucide-react'
import katex from 'katex'
import 'prosemirror-view/style/prosemirror.css'
import './writer.css'

function el(tag, cls = '', value = '') {
  const node = document.createElement(tag)
  if (cls) node.className = cls
  if (value) node.textContent = value
  return node
}
function preview(container, tex: string, a, block = false) {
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
function readTable(raw: string) {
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
function assetEditor(item, a, close) {
  return <EditToken key={item.pos} item={item} a={a} close={close} />
}
function EditToken({ item, a, close }: any) {
  const { t } = a
  const [raw, set] = useState(item.tex),
    [source, toggle] = useState(false)
  const previewRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const n = previewRef.current
    if (n) {
      n.replaceChildren()
      preview(n, raw, a, true)
    }
  }, [raw])
  const groups = argsOf(raw)
  const math = raw.match(
    /^(\\begin\{(?:equation\*?|align\*?|gather\*?)\}|\$\$?|\\\[|\\\()([\s\S]*?)(\\end\{[^}]+\}|\$\$?|\\\]|\\\))$/,
  )
  const table = readTable(raw)
  const graphic = raw.match(/\\includegraphics(\[[^\]]*\])?\s*\{([^}]+)\}/)
  const scale = graphic?.[1]?.match(/width\s*=\s*([\d.]+)\\(linewidth|textwidth|columnwidth)/)
  const float = raw.match(/\\begin\{(figure\*?)\}(\[[^\]]*\])?/)
  function resize(width: number) {
    const size = 'width=' + width / 100 + '\\' + (scale?.[2] || 'linewidth')
    const opts = (graphic[1] || '[]')
      .slice(1, -1)
      .split(',')
      .filter((x) => x.trim() && !/^\s*width\s*=/.test(x))
    set(
      raw.replace(
        graphic[0],
        () => '\\includegraphics[' + [...opts, size].join(',') + ']{' + graphic[2] + '}',
      ),
    )
  }
  const caption = raw.match(/\\caption\{([^{}]*)\}/)
  return (
    <Modal title={t('Editar elemento', 'Edit element')} close={close} wide>
      <div className="stack">
        <div ref={previewRef} className="writerAsset renderPreview" />
        {!source && math ? (
          <textarea
            autoFocus
            rows={4}
            value={math[2]}
            onChange={(e) => set(math[1] + e.target.value + math[3])}
          />
        ) : !source && (table || caption || graphic) ? (
          <>
            {graphic && (
              <>
                <label>
                  {t('Arquivo da figura', 'Image file')}
                  <select
                    value={graphic[2]}
                    onChange={(e) =>
                      set(
                        raw.replace(graphic[0], () =>
                          graphic[0].replace('{' + graphic[2] + '}', () => '{' + e.target.value + '}'),
                        ),
                      )
                    }
                  >
                    {[...new Set([graphic[2], ...a.imgs.map((f) => f.name)])].map((n: string) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {t('Largura', 'Width')} ·{' '}
                  {scale ? Math.round(+scale[1] * 100) + '%' : t('Original', 'Original')}
                  <input
                    type="range"
                    min="5"
                    max="100"
                    value={scale ? Math.round(+scale[1] * 100) : 100}
                    onChange={(e) => resize(+e.target.value)}
                  />
                </label>
                {float && (
                  <label>
                    {t('Posição', 'Placement')}
                    <select
                      value={float[2] || ''}
                      onChange={(e) =>
                        set(raw.replace(float[0], () => '\\begin{' + float[1] + '}' + e.target.value))
                      }
                    >
                      {[
                        ...new Set(['', '[htbp]', '[ht]', '[t]', '[b]', '[p]', '[!htbp]', float[2] || '']),
                      ].map((x) => (
                        <option key={x} value={x}>
                          {x || t('Automática', 'Automatic')}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </>
            )}

            {table && <TableTools t={t} raw={raw} set={set} table={table} />}
            {caption && (
              <label>
                {t('Legenda', 'Caption')}
                <input
                  value={caption[1]}
                  onChange={(e) => set(raw.replace(caption[0], () => '\\caption{' + e.target.value + '}'))}
                />
              </label>
            )}
          </>
        ) : !source && groups.length && !raw.startsWith('\\begin') ? (
          groups.map((g, i) => (
            <label key={i}>
              {t('Argumento', 'Argument')} {i + 1}
              <textarea
                rows={g.value.length > 100 ? 4 : 1}
                value={g.value}
                onChange={(e) => set(raw.slice(0, g.start) + e.target.value + raw.slice(g.end))}
              />
            </label>
          ))
        ) : (
          <textarea rows={7} value={raw} onChange={(e) => set(e.target.value)} />
        )}
        <div className="row">
          <Btn icon={CodeXml} active={source} onClick={() => toggle(!source)}>
            LaTeX
          </Btn>
          <span className="grow" />
          <Btn onClick={close}>{t('Cancelar', 'Cancel')}</Btn>
          <Btn
            className="primary"
            icon={Check}
            onClick={() => {
              item.save(raw)
              close()
            }}
          >
            {t('Aplicar', 'Apply')}
          </Btn>
        </div>
      </div>
    </Modal>
  )
}
function metadata(s: string) {
  const fields = []
  for (const m of s.matchAll(
    /^[ \t]*\\(title|author|date|affil|institute|affiliation|titulo|autor|instituicao|data|local|orientador|coorientador|tipotrabalho|preambulo)(?:\[[^\]]*\])?\s*\{/gm,
  )) {
    const i = m.index! + m[0].length,
      j = groupEnd(s, i - 1)
    if (j >= i) fields.push({ name: m[1], from: i, to: j, value: s.slice(i, j) })
  }
  return fields
}
function MetaDialog({ a, head, save, close }: any) {
  const { t } = a
  const [s, set] = useState(head)
  const fields = metadata(s)
  const names = {
    titulo: t('Título', 'Title'),
    autor: t('Autor', 'Author'),
    data: t('Data', 'Date'),
    instituicao: t('Instituição', 'Institution'),
    local: t('Cidade', 'City'),
    orientador: t('Orientador', 'Advisor'),
    coorientador: t('Coorientador', 'Co-advisor'),
    tipotrabalho: t('Tipo de trabalho', 'Document type'),
    preambulo: t('Apresentação', 'Preamble'),
    title: t('Título', 'Title'),
    author: t('Autores', 'Authors'),
    date: t('Data', 'Date'),
    affil: t('Afiliação', 'Affiliation'),
    institute: t('Instituição', 'Institute'),
    affiliation: t('Afiliação', 'Affiliation'),
  }
  return (
    <Modal title={t('Dados do documento', 'Document details')} close={close}>
      <div className="stack">
        {fields.map((g, i) => (
          <label key={i}>
            {names[g.name]}
            <textarea
              rows={2}
              value={g.value}
              onChange={(e) => set(s.slice(0, g.from) + e.target.value + s.slice(g.to))}
            />
          </label>
        ))}
        <div className="row wrap">
          {(/abntex2|\\titulo\{/.test(head)
            ? ['titulo', 'autor', 'data', 'instituicao', 'orientador', 'coorientador', 'local']
            : ['title', 'author', 'date']
          )
            .filter((n) => !fields.some((f) => f.name === n))
            .map((n) => (
              <Btn
                icon={Plus}
                key={n}
                onClick={() => set(s.replace(/\\begin\s*\{document\}/, (m) => '\\' + n + '{}\n' + m))}
              >
                {names[n]}
              </Btn>
            ))}
        </div>
        <small>
          {t(
            'Use \\\\ no campo de autor para acrescentar a afiliação. A exibição depende do modelo e de \\maketitle.',
            'Use \\\\ in the author field for affiliations. Output depends on the template and \\maketitle.',
          )}
        </small>
        <Btn
          icon={Check}
          className="primary"
          onClick={() => {
            save(s)
            close()
          }}
        >
          {t('Aplicar', 'Apply')}
        </Btn>
      </div>
    </Modal>
  )
}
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
      {item && assetEditor(item, a, () => open(null))}
    </div>
  )
}
