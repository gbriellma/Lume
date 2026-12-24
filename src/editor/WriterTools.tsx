import { useState, useRef } from 'react'
import { Modal, Btn } from '../shared/controls'
import { leaf } from '../shared/files'
import {
  Check,
  Plus,
  Minus,
  ArrowUpDown,
  Highlighter,
  AlignLeft,
  AlignRight,
  AlignCenter,
  Table2,
  BookOpen,
  Sigma,
  Link,
  Image as Photo,
  Quote,
  Braces,
} from 'lucide-react'
import { escapeText } from './latexDocument'
import { relative } from '../shared/roots'
import katex from 'katex'
import './writerTools.css'

function gridSource(cells: string[][], format: string, style: string) {
  const row = cells.map((line) => line.map((x) => x || '{}').join(' & ') + ' \\\\')
  if (style !== 'plain') {
    const rule = style === 'book' ? '\\midrule' : '\\hline'
    row.splice(1, 0, rule)
    row.unshift(style === 'book' ? '\\toprule' : '\\hline')
    row.push(style === 'book' ? '\\bottomrule' : '\\hline')
  }
  return '\\begin{tabular}{' + format + '}\n' + row.join('\n') + '\n\\end{tabular}'
}
export function TableTools({ t, table, raw, set }: any) {
  const [focus, point] = useState([0, 0])
  const cells = table.rows.map((row) => row.map((x) => (x === '{}' ? '' : x)))
  const width = cells[0].length
  const [i, j] = [Math.min(focus[0], cells.length - 1), Math.min(focus[1], width - 1)]
  const spec = raw.match(/\\begin\{tabular\}\{([lcr|]+)\}[\s\S]*?\\end\{tabular\}/)
  const format = spec[1].replaceAll('|', '')
  const complex =
    /\\(?:multicolumn|multirow|cline|cmidrule|addlinespace|specialrule|begin)\b|(?<!\\)%/.test(
      table.source,
    ) || format.length !== width
  if (complex)
    return (
      <small>
        {t('Use LaTeX para a estrutura desta tabela.', 'Use LaTeX to change this table structure.')}
      </small>
    )
  function apply(code = spec[1]) {
    const out = gridSource(
      cells,
      code,
      table.source.includes('\\toprule') ? 'book' : table.source.includes('\\hline') ? 'line' : 'plain',
    )
    set(raw.replace(spec[0], () => out))
  }
  function changeCol(remove = false) {
    const loc = [...spec[1].matchAll(/[lcr]/g)][j].index!
    cells.forEach((row) => row.splice(j + (remove ? 0 : 1), remove ? 1 : 0, ...(remove ? [] : [''])))
    apply(
      remove
        ? spec[1].slice(0, loc) + spec[1].slice(loc + 1)
        : spec[1].slice(0, loc + 1) + 'l' + spec[1].slice(loc + 1),
    )
  }
  const numeric = (s) =>
    Number(s.replace(/[{}]/g, '').replace('\\textbf', '').replace(',', '.').trim() || NaN)
  function sort() {
    const sorted = cells.splice(1).sort((x, y) => numeric(y[j]) - numeric(x[j]))
    cells.push(...sorted)
    apply()
  }
  function best() {
    const data = cells
      .slice(1)
      .map((x) => numeric(x[j]))
      .filter(Number.isFinite)
    if (!data.length) return
    const max = Math.max(...data)
    cells.slice(1).forEach((row) => {
      if (numeric(row[j]) === max && !row[j].includes('\\textbf')) row[j] = '\\textbf{' + row[j] + '}'
    })
    apply()
  }
  return (
    <>
      <div className="row wrap gridTools" onMouseDown={(e) => e.preventDefault()}>
        <Btn
          icon={Plus}
          onClick={() => {
            cells.splice(i + 1, 0, Array(width).fill(''))
            point([i + 1, j])
            apply()
          }}
        >
          {t('Linha', 'Row')}
        </Btn>
        <Btn
          label={t('Excluir linha', 'Delete row')}
          disabled={cells.length < 2}
          icon={Minus}
          onClick={() => {
            cells.splice(i, 1)
            apply()
          }}
        />
        <Btn icon={Plus} onClick={() => changeCol()}>
          {t('Coluna', 'Column')}
        </Btn>
        <Btn
          label={t('Excluir coluna', 'Delete column')}
          disabled={width < 2}
          icon={Minus}
          onClick={() => changeCol(true)}
        />
        {[AlignLeft, AlignCenter, AlignRight].map((Icon, k) => (
          <Btn
            key={k}
            label={t(['Esquerda', 'Centro', 'Direita'][k], ['Left', 'Center', 'Right'][k])}
            active={format[j] === 'lcr'[k]}
            icon={Icon}
            onClick={() => {
              let idx = 0
              apply(spec[1].replace(/[lcr]/g, (s) => (idx++ === j ? 'lcr'[k] : s)))
            }}
          />
        ))}
        <Btn
          icon={ArrowUpDown}
          label={t('Ordenar por valor decrescente', 'Sort values descending')}
          onClick={sort}
        />
        <Btn icon={Highlighter} label={t('Destacar máximo', 'Highlight maximum')} onClick={best} />
        <small>
          {i + 1} × {j + 1}
        </small>
      </div>
      <div className="spread">
        <table>
          <tbody>
            {cells.map((row, r) => (
              <tr key={r}>
                {row.map((value, c) => (
                  <td key={c} className={i === r && j === c ? 'cellFocus' : ''}>
                    <input
                      value={value}
                      onFocus={() => point([r, c])}
                      onChange={(e) => {
                        cells[r][c] = e.target.value.replace(/(?<!\\)&/g, '\\&')
                        apply()
                      }}
                      onPaste={(e) => {
                        const payload = e.clipboardData.getData('text/plain').replace(/\r/g, '').trimEnd()
                        if (!/[\t\n]/.test(payload)) return
                        e.preventDefault()
                        const arr = payload.split('\n').map((s) => s.split('\t'))
                        if (arr.length > 250 || arr.some((x) => x.length > 50)) return
                        const size = Math.max(width, ...arr.map((x) => c + x.length))
                        while (cells.length < r + arr.length) cells.push([])
                        for (const line of cells) while (line.length < size) line.push('')
                        arr.forEach((line, y) =>
                          line.forEach((str, x) => (cells[r + y][c + x] = escapeText(str))),
                        )
                        apply(spec[1] + 'l'.repeat(size - width))
                      }}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <small>
        {t(
          'Clique em uma célula para escolher a linha ou coluna. Cole dados de uma planilha. Ajustes de estrutura normalizam a formatação da tabela.',
          'Focus a cell to choose a row or column. Paste spreadsheet values. Structural edits normalize table formatting.',
        )}
      </small>
    </>
  )
}

export function InsertBlock({ a, close, insert }: any) {
  const { t, refs, imgs, labels } = a
  const [tab, choose] = useState('math'),
    [value, type] = useState(''),
    [search, filter] = useState(''),
    [display, block] = useState(false),
    [caption, title] = useState(''),
    [size, scale] = useState(80),
    [rows, lines] = useState(3),
    [cols, columns] = useState(3)
  const entry = useRef<HTMLTextAreaElement>(null)
  const modes = [
    ['math', Sigma, t('Equação', 'Equation')],
    ['cite', BookOpen, t('Citação', 'Citation')],
    ['ref', Link, t('Referência', 'Reference')],
    ['image', Photo, t('Figura', 'Figure')],
    ['table', Table2, t('Tabela', 'Table')],
    ['footnote', Quote, t('Nota', 'Note')],
    ['tex', Braces, 'LaTeX'],
  ]
  const match = (str) => str.toLowerCase().includes(search.toLowerCase())
  const captionTex = caption ? '\\caption{' + escapeText(caption) + '}\n' : ''
  const prefix = relative(a.main, '') // directory of the main document
  const image = prefix && value.startsWith(prefix + '/') ? value.slice(prefix.length + 1) : value
  const tex =
    tab === 'table'
      ? '\\begin{table}[htbp]\n\\centering\n' +
        captionTex +
        gridSource(
          Array.from({ length: rows }, () => Array(cols).fill('')),
          'l'.repeat(cols),
          'line',
        ) +
        '\n\\end{table}'
      : !value.trim()
        ? ''
        : tab === 'math'
          ? display
            ? '\\[\n' + value + '\n\\]'
            : '$' + value + '$'
          : tab === 'image'
            ? '\\begin{figure}[htbp]\n\\centering\n\\includegraphics[width=' +
              size / 100 +
              '\\linewidth]{' +
              image +
              '}\n' +
              captionTex +
              '\\label{fig:' +
              leaf(value)
                .split('.')[0]
                .replace(/[^\w-]+/g, '-') +
              '}\n\\end{figure}'
            : tab === 'tex'
              ? value
              : '\\' + tab + '{' + (tab === 'footnote' ? escapeText(value) : value) + '}'
  function symbol(s) {
    const input = entry.current
    const start = input.selectionStart
    const finish = input.selectionEnd
    const pos = s.includes('{}') ? s.indexOf('{}') + 1 : s.length
    type(value.slice(0, start) + s + value.slice(finish))
    requestAnimationFrame(() => {
      input.focus()
      input.setSelectionRange(start + pos, start + pos)
    })
  }
  return (
    <Modal wide title={t('Inserir no documento', 'Insert into document')} close={close}>
      <div className="stack insertBlock">
        <div className="row wrap">
          {modes.map(([id, Icon, s]: any) => (
            <Btn
              key={id}
              icon={Icon}
              active={tab === id}
              onClick={() => {
                choose(id)
                type('')
                filter('')
                title('')
              }}
            >
              {s}
            </Btn>
          ))}
        </div>
        {tab === 'math' && (
          <>
            <div
              className="mathPreview"
              dangerouslySetInnerHTML={{
                __html: katex.renderToString(value || '\\square', {
                  trust: false,
                  displayMode: true,
                  throwOnError: false,
                  maxSize: 12,
                  maxExpand: 500,
                }),
              }}
            />
            <div className="row wrap">
              {[
                '\\frac{}{}',
                '\\sqrt{}',
                '^{}',
                '_{}',
                '\\sum_{}^{}',
                '\\int_{}^{}',
                '\\alpha ',
                '\\beta ',
                '\\sigma ',
                '\\pi ',
                '\\infty ',
                '\\leq ',
                '\\neq ',
                '\\pm ',
                '\\times ',
                '\\begin{pmatrix}a&b\\\\c&d\\end{pmatrix}',
              ].map((s, i) => (
                <Btn className="border" key={i} onClick={() => symbol(s)}>
                  {
                    [
                      'a/b',
                      '√',
                      'x²',
                      'xₙ',
                      '∑',
                      '∫',
                      'α',
                      'β',
                      'σ',
                      'π',
                      '∞',
                      '≤',
                      '≠',
                      '±',
                      '×',
                      t('Matriz', 'Matrix'),
                    ][i]
                  }
                </Btn>
              ))}
            </div>
            <label className="row">
              <input type="checkbox" checked={display} onChange={() => block(!display)} />
              {t('Equação em destaque', 'Display equation')}
            </label>
          </>
        )}
        {['math', 'tex', 'footnote'].includes(tab) && (
          <textarea autoFocus rows={3} ref={entry} value={value} onChange={(e) => type(e.target.value)} />
        )}
        {['cite', 'ref', 'image'].includes(tab) && (
          <>
            <input
              placeholder={t('Pesquisar no projeto', 'Search project')}
              value={search}
              onChange={(e) => filter(e.target.value)}
            />
            <div className="insertList">
              {(tab === 'cite'
                ? refs.map((r) => [r.key, [r.author, r.year, r.title].filter(Boolean).join(' · ')])
                : tab === 'image'
                  ? imgs.map((f) => [f.name, ''])
                  : labels.map((k) => [k, ''])
              )
                .filter((x) => match(x.join(' ')))
                .map(([k, s], i) => (
                  <button
                    key={i}
                    className={'row ' + (value === k ? 'selected' : '')}
                    onClick={() => type(k)}
                  >
                    {tab === 'image' && <img src={a.src(k)} />}
                    <span className="grow">
                      {k}
                      <small>{s}</small>
                    </span>
                    {value === k && <Check size={16} />}
                  </button>
                ))}
            </div>
          </>
        )}
        {tab === 'image' && (
          <label>
            {t('Largura', 'Width')} · {size}%
            <input type="range" value={size} min={5} max={100} onChange={(e) => scale(+e.target.value)} />
          </label>
        )}
        {tab === 'table' && (
          <div className="row">
            <label>
              {t('Linhas', 'Rows')}
              <input
                type="number"
                value={rows}
                min={1}
                max={100}
                onChange={(e) => lines(Math.max(1, Math.min(100, Math.floor(+e.target.value))))}
              />
            </label>
            <label>
              {t('Colunas', 'Columns')}
              <input
                type="number"
                value={cols}
                min={1}
                max={25}
                onChange={(e) => columns(Math.max(1, Math.min(25, Math.floor(+e.target.value))))}
              />
            </label>
          </div>
        )}
        {['image', 'table'].includes(tab) && (
          <label>
            {t('Legenda', 'Caption')}
            <input value={caption} onChange={(e) => title(e.target.value)} />
          </label>
        )}
        <div className="row">
          <small className="grow">
            {tab === 'image' ? 'graphicx' : tab === 'math' ? 'KaTeX · amsmath' : leaf(a.active)}
          </small>
          <Btn onClick={close}>{t('Cancelar', 'Cancel')}</Btn>
          <Btn
            className="primary"
            disabled={!tex}
            icon={Plus}
            onClick={() => {
              insert(tex)
              close()
            }}
          >
            {t('Inserir', 'Insert')}
          </Btn>
        </div>
      </div>
    </Modal>
  )
}
