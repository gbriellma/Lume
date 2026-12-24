import { useMemo, useState } from 'react'
import { Btn } from '../shared/controls'
import { leaf, parent } from '../shared/files'
import { Plus, Copy, Table2, ChartNoAxesCombined, Sigma } from 'lucide-react'
function table(s: string, sep: string) {
  const rows: string[][] = []
  let field = '',
    quoted = false,
    row: string[] = []
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (c === '"') {
      if (quoted && s[i + 1] === '"') {
        field += '"'
        i++
      } else quoted = !quoted
    } else if (!quoted && (c === sep || c === '\n')) {
      row.push(field.trim())
      field = ''
      if (c === '\n') {
        rows.push(row)
        row = []
      }
    } else field += c
  }
  if (field || row.length) {
    row.push(field.trim())
    rows.push(row)
  }
  return rows
}
export function DataLink({ a, close }: any) {
  const { active, files, t, texts, main } = a
  const available = files.filter((f) => /\.(csv|tsv)$/i.test(f.name) && texts[f.name])
  const [name, pick] = useState(available.find((f) => f.name === active)?.name || available[0]?.name || ''),
    [mode, choose] = useState('table'),
    [col, select] = useState(1),
    [row, index] = useState(0),
    [macro, set] = useState('Resultado'),
    [axis, xAxis] = useState(0),
    [kind, change] = useState('line')
  const data = texts[name] || '',
    line = data.split('\n')[0]
  const sep = line.includes('\t') ? '\t' : line.includes(';') ? ';' : ','
  const rows = useMemo(() => table(data, sep), [data, sep])
  const head = rows[0] || []
  const selected = rows[row + 1]?.[col]
  const filepath = name.startsWith(parent(main)) ? name.slice(parent(main).length) : name
  const options = 'col sep=' + { ',': 'comma', ';': 'semicolon', '\t': 'tab' }[sep]
  const read = '\\pgfplotstableread[' + options + ']{' + filepath + '}\\lumeData\n'
  const code =
    mode === 'table'
      ? '\\begin{table}[htbp]\n\\centering\n\\pgfplotstabletypeset[\n  ' +
        options +
        ',\n  string type,\n  every head row/.style={before row=\\hline, after row=\\hline},\n  every last row/.style={after row=\\hline}\n]{' +
        filepath +
        '}\n\\end{table}\n'
      : mode === 'value'
        ? read +
          '\\pgfplotstablegetelem{' +
          row +
          '}{[index]' +
          col +
          '}\\of\\lumeData\n\\let\\' +
          macro +
          '\\pgfplotsretval\n\\' +
          macro +
          '{}\n'
        : '\\begin{tikzpicture}\n\\begin{axis}[grid=major,width=.9\\linewidth]\n\\addplot[' +
          { line: 'mark=*,thick', bar: 'ybar,fill=teal', points: 'only marks' }[kind] +
          '] table[' +
          options +
          ', x index=' +
          axis +
          ', y index=' +
          col +
          ']{' +
          filepath +
          '};\n\\end{axis}\n\\end{tikzpicture}\n'
  const pkg = mode === 'plot' ? 'pgfplots' : 'pgfplotstable'
  const optionsList = head.map((s, i) => (
    <option key={i} value={i}>
      {s}
    </option>
  ))
  const numeric = rows
    .slice(1)
    .every((r) => r[col]?.trim() && Number.isFinite(+r[col]) && r[axis]?.trim() && Number.isFinite(+r[axis]))
  const valid =
    mode === 'table' ||
    (mode === 'value' && selected !== undefined && /^[A-Za-z]+$/.test(macro)) ||
    (mode === 'plot' && numeric)
  return (
    <div className="stack">
      <p>
        {t(
          'O LaTeX lê a fonte de dados a cada compilação. Edite o CSV no projeto ou atualize o arquivo com seu experimento.',
          'LaTeX reads the dataset at build time. Edit the CSV or update it from your experiment.',
        )}
      </p>
      <div className="row">
        <select
          value={name}
          onChange={(e) => {
            pick(e.target.value)
            index(0)
            select(0)
          }}
        >
          {available.map((f) => (
            <option key={f.name}>{f.name}</option>
          ))}
        </select>
        <Btn
          className="border"
          icon={Plus}
          onClick={() => {
            close()
            a.choose(parent(main))
          }}
        >
          CSV / TSV
        </Btn>
      </div>
      {name && (
        <>
          <div className="seg">
            {[
              ['table', t('Tabela', 'Table'), Table2],
              ['plot', t('Gráfico', 'Plot'), ChartNoAxesCombined],
              ['value', t('Variável', 'Variable'), Sigma],
            ].map(([id, s, I]: any) => (
              <Btn key={id} active={mode === id} icon={I} onClick={() => choose(id)}>
                {s}
              </Btn>
            ))}
          </div>
          <div className="spread">
            <table>
              <tbody>
                {rows.slice(0, 101).map((r, i) => (
                  <tr key={i}>
                    {r.map((s, j) => (
                      <td key={j}>
                        <button
                          style={{ padding: '8px 12px', width: '100%', fontWeight: i ? 400 : 600 }}
                          className={
                            (mode === 'value' && i === row + 1 && j === col) ||
                            (mode === 'plot' && (j === col || j === axis))
                              ? 'selected'
                              : ''
                          }
                          onClick={() => {
                            select(j)
                            if (i) index(i - 1)
                          }}
                        >
                          {s}
                        </button>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <small>
            {rows.length - 1} {t('linhas • prévia das primeiras 100', 'rows • preview of first 100')}
          </small>
          {mode === 'value' && (
            <div className="row">
              <label>
                {t('Linha de dados', 'Data row')}
                <input
                  type="number"
                  value={row + 1}
                  min={1}
                  max={rows.length - 1}
                  onChange={(e) => index(+e.target.value - 1)}
                />
              </label>
              <label>
                {t('Coluna', 'Column')}
                <select value={col} onChange={(e) => select(+e.target.value)}>
                  {optionsList}
                </select>
              </label>
              <label>
                {t('Comando', 'Command')}
                <input value={macro} onChange={(e) => set(e.target.value)} />
              </label>
              <b>{selected}</b>
            </div>
          )}
          {mode === 'plot' && (
            <div className="row">
              <label>
                X
                <select value={axis} onChange={(e) => xAxis(+e.target.value)}>
                  {optionsList}
                </select>
              </label>
              <label>
                Y
                <select value={col} onChange={(e) => select(+e.target.value)}>
                  {optionsList}
                </select>
              </label>
              <select value={kind} onChange={(e) => change(e.target.value)}>
                <option value="line">{t('Linha', 'Line')}</option>
                <option value="bar">{t('Barras', 'Bars')}</option>
                <option value="points">{t('Dispersão', 'Scatter')}</option>
              </select>
              {!numeric && <small>{t('Selecione duas colunas numéricas', 'Select numeric columns')}</small>}
            </div>
          )}
          <pre className="preview">{code}</pre>
          <small>
            {t('Requer', 'Requires')} {'\\usepackage{' + pkg + '}'} •{' '}
            {t(
              'Use uma tabela simples com cabeçalho, ponto decimal e valores compatíveis com LaTeX. Confira a ordem das linhas e colunas.',
              'Use simple data with headers, decimal points and TeX-compatible values. Check row and column ordering.',
            )}
          </small>
          <div className="row end">
            <Btn icon={Copy} onClick={() => navigator.clipboard.writeText(code)}>
              {t('Copiar', 'Copy')}
            </Btn>
            <Btn
              disabled={!valid || !main}
              icon={Plus}
              className="primary"
              onClick={() => {
                const target = active.endsWith('.tex') ? active : main
                if (
                  !(texts[main] || '').includes('{' + pkg + '}') &&
                  confirm(t('Adicionar o pacote ao preâmbulo?', 'Add package to preamble?'))
                ) {
                  const doc = texts[main].replace(
                    '\\begin{document}',
                    '\\usepackage{' + pkg + '}\n\\begin{document}',
                  )
                  if (main === active) {
                    const v = a.view.current,
                      at = v.state.doc.toString().indexOf('\\begin{document}')
                    if (at >= 0) v.dispatch({ changes: { from: at, insert: '\\usepackage{' + pkg + '}\n' } })
                  } else a.edit(main, doc)
                }
                if (target === active) a.insert(code)
                else {
                  const s = a.live.current.texts[main],
                    at = s.lastIndexOf('\\end{document}')
                  a.edit(main, at >= 0 ? s.slice(0, at) + code + s.slice(at) : s + '\n' + code)
                  a.go(main)
                }
                close()
              }}
            >
              {t('Inserir em ', 'Insert in ') + leaf(active.endsWith('.tex') ? active : main)}
            </Btn>
          </div>
        </>
      )}
    </div>
  )
}
