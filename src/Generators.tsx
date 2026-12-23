import React, { useState } from 'react'
import katex from 'katex'
import { Btn, leaf, parent, readData } from './shared'
import {
  Check,
  Copy,
  Plus,
  Upload,
  Minus,
  Search,
  BookOpen,
  ArrowDownToLine,
  ImagePlus,
  Sparkles,
} from 'lucide-react'
const escapeTex = (s: string) => s.replace(/([%&#_$])/g, '\\$1')
export function Generator({ a, close }: any) {
  const { t, dialog, main, active, imgs, src } = a
  const math = dialog === 'math',
    figure = dialog === 'figure',
    chart = dialog === 'chart'
  const [value, change] = useState(a.pos.text || '\\int_0^\\infty e^{-x^2}\\,dx = \\frac{\\sqrt{\\pi}}{2}'),
    [caption, title] = useState(''),
    [width, size] = useState(80),
    [position, place] = useState('htbp'),
    [file, pick] = useState(a.image),
    [second, compare] = useState(''),
    [grid, fill] = useState<string[][]>(
      chart
        ? [
            ['x', 'y'],
            ['0', '0'],
            ['1', '1'],
            ['2', '4'],
          ]
        : [
            [t('Método', 'Method'), 'PSNR (dB)', t('Tempo (ms)', 'Time (ms)')],
            ['', '', ''],
            ['', '', ''],
          ],
    ),
    [align, setAlign] = useState('lrr'),
    [style, mode] = useState(math ? 'equation' : chart ? 'line' : 'booktabs'),
    [bold, best] = useState(false),
    [precision, round] = useState(-1)
  const slug = (n) =>
    leaf(n)
      .replace(/\.[^.]+$/, '')
      .normalize('NFD')
      .replace(/[^\w-]/g, '')
      .toLowerCase()
  const fpath = (n) => (n.startsWith(parent(main)) ? n.slice(parent(main).length) : n)
  const cell = (s, i, j) => {
    if (!i || !j || !s.trim() || !Number.isFinite(+s)) return escapeTex(s)
    let out = precision < 0 ? s : (+s).toFixed(precision)
    if (
      bold &&
      +s ===
        Math.max(
          ...grid
            .slice(1)
            .map((r) => +r[j])
            .filter(Number.isFinite),
        )
    )
      out = '\\textbf{' + out + '}'
    return out
  }
  const tab = grid
    .map(
      (row, i) =>
        row.map((s, j) => cell(s, i, j)).join(' & ') +
        ' \\\\' +
        (!i ? (style === 'booktabs' ? '\n\\midrule' : '\n\\hline') : ''),
    )
    .join('\n')
  const col = grid[0].map((_, i) => align[i] || 'r').join('')
  const cap = caption ? '\\caption{' + escapeTex(caption) + '}\n' : ''
  const sub = (n) =>
    '  \\begin{subfigure}{0.48\\linewidth}\n    \\includegraphics[width=\\linewidth]{' +
    fpath(n) +
    '}\n    \\caption{}\n  \\end{subfigure}'
  const coord = grid
    .slice(1)
    .filter((r) => Number.isFinite(+r[0]) && Number.isFinite(+r[1]))
    .map((r) => '(' + Number(r[0]) + ',' + Number(r[1]) + ')')
    .join(' ')
  const code = math
    ? style === 'inline'
      ? '$' + value + '$'
      : '\\begin{' + style + '}\n  ' + value + '\n\\end{' + style + '}'
    : figure
      ? '\\begin{figure}[' +
        position +
        ']\n  \\centering\n' +
        (second
          ? sub(file) + '\\hfill\n' + sub(second)
          : '  \\includegraphics[width=' + width / 100 + '\\linewidth]{' + fpath(file) + '}') +
        '\n  \\caption{' +
        escapeTex(caption) +
        '}\n  \\label{fig:' +
        slug(file) +
        '}\n\\end{figure}\n'
      : chart
        ? '\\begin{tikzpicture}\n\\begin{axis}[width=0.9\\linewidth, grid=major, xlabel={' +
          escapeTex(grid[0][0]) +
          '}, ylabel={' +
          escapeTex(grid[0][1]) +
          '}]\n\\addplot[' +
          { line: 'thick,mark=*', scatter: 'only marks', bar: 'ybar,fill=teal' }[style] +
          '] coordinates {' +
          coord +
          '};\n\\end{axis}\n\\end{tikzpicture}'
        : '\\begin{table}[htbp]\n\\centering\n' +
          cap +
          '\\begin{tabular}{' +
          col +
          '}\n' +
          (style === 'booktabs' ? '\\toprule\n' : '\\hline\n') +
          tab +
          '\n' +
          (style === 'booktabs' ? '\\bottomrule' : '\\hline') +
          '\n\\end{tabular}\n\\end{table}\n'
  function parse(s) {
    const rows = s
      .trim()
      .split(/\r?\n/)
      .map((line) => line.split(s.includes('\t') ? '\t' : s.includes(';') ? ';' : ','))
    const w = Math.max(...rows.map((r) => r.length))
    if (w > 60 || rows.length > 500) return a.toast('Máx. 500 × 60')
    fill(rows.map((r) => Array.from({ length: w }, (_, i) => r[i] || '')))
  }
  function insert() {
    a.insert(code)
    close()
  }
  const names = [
    ['equation', 'equation*', 'align', 'align*', 'inline'],
    ['booktabs', 'tabular'],
    ['line', 'bar', 'scatter'],
  ][math ? 0 : chart ? 2 : 1]
  return (
    <div className="stack">
      {math ? (
        <>
          <div
            className="mathPreview"
            dangerouslySetInnerHTML={{
              __html: katex.renderToString(value, { throwOnError: false, displayMode: true }),
            }}
          />
          <div className="symbols">
            {[
              '\\alpha',
              '\\beta',
              '\\gamma',
              '\\delta',
              '\\lambda',
              '\\sigma',
              '\\pi',
              '\\mu',
              '\\infty',
              '\\sum',
              '\\int',
              '\\sqrt{x}',
              '\\frac{a}{b}',
              '\\pm',
              '\\leq',
              '\\neq',
              '\\approx',
              '\\times',
              '\\partial',
              '\\nabla',
              '\\rightarrow',
              '\\mathbb{R}',
              '\\begin{bmatrix} a & b \\\\ c & d \\end{bmatrix}',
              '\\begin{cases}x+y=1\\\\x-y=0\\end{cases}',
            ].map((s) => (
              <button
                key={s}
                title={s}
                onClick={() => change(value + ' ' + s)}
                dangerouslySetInnerHTML={{ __html: katex.renderToString(s, { throwOnError: false }) }}
              />
            ))}
          </div>
          <textarea rows={4} value={value} onChange={(e) => change(e.target.value)} />
        </>
      ) : figure ? (
        <>
          <div className="figureGrid">
            {imgs.map((f) => (
              <button key={f.name} className={f.name === file ? 'selected' : ''} onClick={() => pick(f.name)}>
                <img src={src(f.name)} />
                <span className="truncate">{leaf(f.name)}</span>
              </button>
            ))}
            <Btn
              icon={Upload}
              onClick={() => {
                close()
                a.choose('figuras/')
              }}
            >
              {t('Enviar', 'Upload')}
            </Btn>
          </div>
          <div className="row">
            <label>
              {t('Posição', 'Position')}
              <select value={position} onChange={(e) => place(e.target.value)}>
                {['htbp', 'ht', 't', 'b', 'p', '!ht'].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <label className="grow">
              {t('Largura', 'Width')} • {width}%
              <input
                type="range"
                min="5"
                disabled={!!second}
                value={width}
                onChange={(e) => size(+e.target.value)}
              />
            </label>
            <label>
              {t('Subfigura', 'Subfigure')}
              <select value={second} onChange={(e) => compare(e.target.value)}>
                <option value="">—</option>
                {imgs
                  .filter((f) => f.name !== file)
                  .map((f) => (
                    <option key={f.name}>{f.name}</option>
                  ))}
              </select>
            </label>
          </div>
        </>
      ) : (
        <>
          <div className="spread">
            <table>
              <tbody>
                {grid.map((r, i) => (
                  <tr key={i}>
                    {r.map((s, j) => (
                      <td key={j}>
                        <input
                          value={s}
                          onChange={(e) =>
                            fill(
                              grid.map((r, k) =>
                                k === i ? r.map((v, l) => (l === j ? e.target.value : v)) : r,
                              ),
                            )
                          }
                          onPaste={(e) => {
                            const val = e.clipboardData.getData('text')
                            if (/[\n\t]/.test(val)) {
                              e.preventDefault()
                              parse(val)
                            }
                          }}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="row wrap">
            <Btn icon={Plus} onClick={() => fill([...grid, grid[0].map(() => '')])}>
              {t('Linha', 'Row')}
            </Btn>
            <Btn disabled={grid.length <= 2} icon={Minus} onClick={() => fill(grid.slice(0, -1))} />
            {!chart && (
              <>
                <Btn icon={Plus} onClick={() => fill(grid.map((r) => [...r, '']))}>
                  {t('Coluna', 'Column')}
                </Btn>
                <Btn
                  disabled={grid[0].length <= 1}
                  icon={Minus}
                  onClick={() => fill(grid.map((r) => r.slice(0, -1)))}
                />
              </>
            )}
            <label className="fileBtn">
              CSV / TSV
              <input
                hidden
                type="file"
                accept=".csv,.tsv"
                onChange={async (e) => {
                  if (e.target.files?.length) parse(await e.target.files[0].text())
                }}
              />
            </label>
          </div>
          {!chart && (
            <div className="row">
              <label>
                {t('Alinhamento', 'Alignment')}{' '}
                <input value={align} onChange={(e) => setAlign(e.target.value.replace(/[^lcr]/g, ''))} />
              </label>
              <label>
                {t('Decimais', 'Decimals')}
                <select value={precision} onChange={(e) => round(+e.target.value)}>
                  {[-1, 0, 1, 2, 3, 4].map((n) => (
                    <option value={n} key={n}>
                      {n < 0 ? 'Auto' : n}
                    </option>
                  ))}
                </select>
              </label>
              <label className="row">
                <input type="checkbox" checked={bold} onChange={() => best(!bold)} />
                {t('Máximos', 'Maxima')}
              </label>
            </div>
          )}
        </>
      )}
      {!math && !chart && (
        <input
          placeholder={t('Legenda', 'Caption')}
          value={caption}
          onChange={(e) => title(e.target.value)}
        />
      )}
      {!figure && (
        <select value={style} onChange={(e) => mode(e.target.value)}>
          {names.map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      )}
      <small>
        {t('Pacotes necessários', 'Required packages')} •{' '}
        {math
          ? 'amsmath, amssymb'
          : chart
            ? 'pgfplots'
            : figure
              ? 'graphicx' + (second ? ', subcaption' : '')
              : style === 'booktabs'
                ? 'booktabs'
                : '—'}
      </small>
      <pre className="preview">{code}</pre>
      <div className="row end">
        <Btn icon={Copy} onClick={() => navigator.clipboard.writeText(code)}>
          {t('Copiar', 'Copy')}
        </Btn>
        <Btn className="primary" icon={Plus} disabled={figure && !file} onClick={insert}>
          {t('Inserir no documento', 'Insert in document')}
        </Btn>
      </div>
    </div>
  )
}
export function Bibliography({ a, close }: any) {
  const { t, refs, files, texts } = a
  const [q, set] = useState(''),
    [found, results] = useState<any[]>([]),
    [pending, wait] = useState(false),
    [entry, write] = useState(''),
    [original, edit] = useState<any>(),
    [bib, target] = useState(files.find((f) => f.name.endsWith('.bib'))?.name || 'referencias.bib')
  const local = refs.filter((r) => r.raw.toLowerCase().includes(q.toLowerCase()))
  async function search() {
    wait(true)
    try {
      const doi = q.match(/^(?:https?:\/\/doi.org\/)?10\./i)
      results(await a.post('search', doi ? { doi: q } : { q }))
    } finally {
      wait(false)
    }
  }
  function load(r) {
    const authors = (r.author || []).map((x) => [x.family, x.given].filter(Boolean).join(', ')).join(' and '),
      year = r.issued?.['date-parts']?.[0]?.[0] || ''
    const key = ((r.author?.[0]?.family || 'ref') + year).normalize('NFD').replace(/\W/g, '')
    write(
      '@article{' +
        key +
        ',\n  title = {' +
        escapeTex(r.title?.[0] || '') +
        '},\n  author = {' +
        escapeTex(authors) +
        '},\n  journal = {' +
        escapeTex(r['container-title']?.[0] || '') +
        '},\n  year = {' +
        year +
        '},\n  doi = {' +
        (r.DOI || '') +
        '}\n}',
    )
    edit(null)
  }
  async function save() {
    const key = entry.match(/@\w+\s*\{([^,]+),/)?.[1]
    if (!key || refs.some((r) => r.key === key && r !== original))
      return a.toast(t('Chave inválida ou duplicada', 'Invalid or duplicate key'))
    const n = original?.name || bib
    const content = original
      ? texts[n].replace(original.raw, () => entry)
      : (texts[n] || '') + '\n\n' + entry + '\n'
    await a.apply({ [n]: content }, 'BibTeX')
    write('')
    edit(null)
    results([])
    set('')
  }
  return (
    <div className="stack">
      <div className="row">
        <input
          autoFocus
          placeholder={t('Chave, título ou DOI', 'Key, title or DOI')}
          value={q}
          onChange={(e) => {
            set(e.target.value)
            results([])
          }}
        />
        <Btn className="border" icon={Search} disabled={!q || pending} onClick={search}>
          Crossref
        </Btn>
        <Btn icon={Plus} onClick={() => load({})}>
          {t('Nova', 'New')}
        </Btn>
      </div>
      {entry ? (
        <>
          <textarea rows={10} value={entry} onChange={(e) => write(e.target.value)} />
          <div className="row">
            <input
              value={original?.name || bib}
              disabled={!!original}
              onChange={(e) => target(e.target.value)}
            />
            <Btn onClick={() => write('')}>{t('Voltar', 'Back')}</Btn>
            <Btn className="primary" onClick={save}>
              {t('Salvar', 'Save')}
            </Btn>
          </div>
        </>
      ) : (
        <>
          {found.map((r, i) => (
            <button key={i} className="card" onClick={() => load(r)}>
              <b>{r.title?.[0]}</b>
              <small>{r.DOI}</small>
            </button>
          ))}
          {local.map((r, i) => (
            <div className="card row" key={i}>
              <button
                className="grow"
                onClick={() => {
                  edit(r)
                  write(r.raw)
                }}
              >
                <b>{r.title}</b>
                <p>
                  {r.author} • {r.year}
                </p>
                <small>
                  {r.name} • {r.key}
                </small>
              </button>
              <Btn
                icon={BookOpen}
                className="soft"
                onClick={() => {
                  a.insert('\\cite{' + r.key + '}')
                  close()
                }}
              >
                {t('Citar', 'Cite')}
              </Btn>
            </div>
          ))}
          <small>
            {local.length}{' '}
            {t(
              'entradas locais. Clique no título para editar. A busca externa envia apenas sua consulta ao Crossref.',
              'local entries. Click a title to edit. External search shares only your query with Crossref.',
            )}
          </small>
        </>
      )}
    </div>
  )
}
