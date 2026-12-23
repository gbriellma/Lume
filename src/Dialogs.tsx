import React, { useState, useRef, useEffect } from 'react'
import {
  Star,
  Plus,
  Copy,
  Trash2,
  Download,
  Upload,
  BookOpen,
  Image as Photo,
  Table2,
  Sigma,
  Settings,
  Files,
  Check,
  Play,
  Square,
  History,
  Columns2,
  Focus,
  Search,
  ArrowRight,
  ChevronRight,
  Sparkles,
  FolderOpen,
  ClipboardCheck,
  Terminal,
  Globe,
  Keyboard,
  AlignLeft,
  SquarePen,
  RefreshCw,
  Sun,
  Moon,
  PanelLeft,
  PanelRight,
  ChartNoAxesCombined,
  FileText,
  Undo2,
  GitCompare,
  HardDrive,
  Command,
  FileStack,
  CheckSquare,
  FileDown,
  ChevronDown,
} from 'lucide-react'
import { Btn, Modal, readData, api, url, leaf, texFiles, usePref } from './shared'
import { DisplaySettings } from './Windows'
import { Monitor } from 'lucide-react'
import { Diff } from './Assistant'
import { DataLink } from './Data'
import { Generator, Bibliography } from './Generators'
export function Dialogs({ a }: any) {
  const { t, p, post, dialog, modal, env, main, active, texts, logs, issues, go, flush, toast } = a,
    close = () => modal('')
  const [q, set] = useState(''),
    [index, select] = useState(
      dialog === 'logs'
        ? Math.max(
            0,
            logs.findIndex((l) => l.main === main),
          )
        : 0,
    ),
    [history, versions] = useState<any[]>([]),
    [preview, look] = useState<any>(),
    [trash, removed] = useState<any[]>([]),
    [template, choose] = useState('artigo'),
    [newName, name] = useState(''),
    [zip, load] = useState<File>(),
    [step, page] = useState(''),
    [lock, busy] = useState(false),
    [todos, tasks] = usePref<any[]>(p + '.tasks', []),
    [limit, goal] = usePref(p + '.pages', 8),
    [file, show] = useState(''),
    [tab, switchTab] = useState('general'),
    [prompt, ask] = useState('')
  const [disk, setDisk] = useState<any>()
  useEffect(() => {
    if (dialog === 'drafts')
      post('open')
        .then(setDisk)
        .catch(() => {})
  }, [dialog])
  async function checkTex() {
    const { lines } = await post('lint', { text: texts[active] })
    a.lintResults(
      lines.map((s) => {
        const [line, col, code, ...message] = s.split(':')
        return {
          name: active,
          line: +line,
          col: +col,
          msg: 'ChkTeX ' + code + ' • ' + message.join(':'),
          info: true,
        }
      }),
    )
    toast('ChkTeX • ' + lines.length)
  }
  const labels = {
    data: t('Vincular dados experimentais', 'Link experimental data'),
    drafts: t('Recuperar edições locais', 'Recover local edits'),
    projects: t('Meus projetos', 'Projects'),
    history: t('Histórico e lixeira', 'History and trash'),
    compile: t('Compilação', 'Build settings'),
    commands: t('Paleta de comandos', 'Command palette'),
    screens: t('Telas e janelas', 'Displays & windows'),
    layout: t('Layout e aparência', 'Layout and appearance'),
    settings: t('Preferências', 'Settings'),
    logs: t('Problemas e compilação', 'Problems and builds'),
    stats: t('Análise do documento', 'Document analysis'),
    review: t('Revisão científica', 'Scientific review'),
    math: t('Equação', 'Equation'),
    table: t('Tabela', 'Table'),
    chart: t('Gráfico • PGFPlots', 'Chart • PGFPlots'),
    figure: t('Inserir figura', 'Insert figure'),
    bib: t('Bibliografia', 'Bibliography'),
  }
  const check = (v, set, label) => (
    <label className="row">
      <input type="checkbox" checked={v} onChange={() => set(!v)} />
      {label}
    </label>
  )
  const btn = (i, label, fn, props = {}) => (
    <Btn icon={i} onClick={fn} {...props}>
      {label}
    </Btn>
  )
  const run = (fn) => () => {
    close()
    fn()
  }
  const action = async (task) => {
    busy(true)
    try {
      await task()
    } finally {
      busy(false)
    }
  }
  async function switchProject(n) {
    await flush()
    a.project(n)
    close()
  }
  async function create() {
    await flush()
    const out = await post('create', {
      name: newName,
      template: step === 'new' ? template : undefined,
      copy: step === 'copy' ? p : undefined,
      zip: zip ? await readData(zip) : undefined,
    })
    if (out.skip?.length) toast(out.skip.length + ' ' + t('itens ignorados no ZIP', 'skipped ZIP entries'))
    await a.init()
    a.project(newName)
    close()
  }
  async function download(kind = '') {
    await flush()
    const link = document.createElement('a')
    link.href = url('zip', { p, kind })
    link.download = p + '.zip'
    link.click()
  }
  async function versionsList() {
    versions(await post('history'))
    removed(await post('trash'))
  }
  useEffect(() => {
    if (dialog === 'history') versionsList()
  }, [])
  async function format() {
    const original = texts[active]
    const { text } = await post('format', { text: original })
    if (text !== original) {
      look({ entries: { [active]: text } })
      show(active)
    } else toast(t('Já formatado', 'Already formatted'))
  }
  function rename() {
    const before = window.prompt(t('Label atual', 'Current label'), a.pos.text || a.labels[0])
    if (!before || !a.labels.includes(before)) return
    const after = window.prompt(t('Novo label', 'New label'), before)
    if (!after || !/^[\w:.-]+$/.test(after) || a.labels.includes(after)) return
    const changed = {}
    for (const [n, s] of texFiles(texts)) {
      const value = s.replace(/\\(?:label|(?:auto|page|eq|c)?ref)\{([^}]+)\}/g, (m, v) =>
        v === before ? m.replace('{' + v + '}', '{' + after + '}') : m,
      )
      if (value !== s) changed[n] = value
    }
    a.apply(changed, 'Labels • ' + before)
    close()
  }
  const commands: any[] = [
    [Files, labels.projects, () => modal('projects')],
    [Play, t('Compilar documento', 'Compile document'), run(() => a.build()), a.hot.compile],
    [Settings, labels.compile, () => modal('compile')],
    [Terminal, labels.logs, () => modal('logs')],
    [ChartNoAxesCombined, labels.data + ' • CSV / TSV', () => modal('data')],
    [Sparkles, t('Assistente IA', 'AI assistant'), run(() => a.assist()), a.hot.assistant],
    [ClipboardCheck, labels.review, () => modal('review')],
    [History, labels.history, () => modal('history')],
    [
      Search,
      t('Buscar e substituir', 'Search and replace'),
      run(() => {
        a.sidebar('search', true)
      }),
    ],
    [FileText, t('Novo arquivo', 'New file'), run(() => a.make())],
    [Upload, t('Enviar arquivos', 'Upload files'), run(() => a.choose())],
    [ChartNoAxesCombined, labels.stats, () => modal('stats')],
    [BookOpen, labels.bib, () => modal('bib')],
    [Sigma, labels.math, () => modal('math')],
    [Table2, labels.table, () => modal('table')],
    [Photo, labels.figure, () => a.figure()],
    [ChartNoAxesCombined, labels.chart, () => modal('chart')],
    [AlignLeft, t('Formatar com latexindent', 'Format using latexindent'), () => action(format)],
    [SquarePen, t('Renomear label no projeto', 'Rename project label'), rename],
    [Focus, t('Modo de concentração', 'Focus mode'), run(() => a.concentrate(!a.focus)), a.hot.focus],
    [Monitor, labels.screens, () => modal('screens')],
    [Columns2, labels.layout, () => modal('layout')],
    [Settings, labels.settings, () => modal('settings')],
    [Download, t('Exportar projeto ZIP', 'Export project ZIP'), run(() => download())],
    [Photo, t('Exportar figuras', 'Export figures'), run(() => download('images'))],
    [BookOpen, t('Exportar bibliografia', 'Export bibliography'), run(() => download('bib'))],
    [
      RefreshCw,
      t('Recarregar do disco', 'Reload from disk'),
      run(async () => {
        await flush()
        await a.refresh()
      }),
    ],
    ...a.files.map((f) => [FileText, f.name, run(() => go(f.name))]),
  ].filter((c) => c[1].toLowerCase().includes(q.toLowerCase()))
  const topics = t(
    'Metodologia|Estatística|Matemática|Bibliografia|Evidências científicas|Linguagem|Normas editoriais|Reprodutibilidade|Consistência',
    'Methodology|Statistics|Mathematics|Bibliography|Scientific evidence|Language|Editorial standards|Reproducibility|Consistency',
  ).split('|')
  const log = logs[index]
  const mcp = JSON.stringify({ command: 'node', args: [env.mcp, p] }, null, 2)
  const anyDiff = preview && (
    <div className="stack">
      <select value={file} onChange={(e) => show(e.target.value)}>
        {Object.keys(preview.entries).map((n) => (
          <option key={n}>{n}</option>
        ))}
      </select>
      <Diff before={texts[file] || ''} after={preview.entries[file]} />
      <div className="row end">
        <Btn onClick={() => look(null)}>{t('Voltar', 'Back')}</Btn>
        {Object.keys(preview.entries).length > 1 &&
          btn(
            History,
            t('Restaurar conjunto', 'Restore set'),
            run(() => a.apply(preview.entries, 'Restaurar versões')),
          )}
        <Btn
          className="primary"
          onClick={run(() => a.apply({ [file]: preview.entries[file] }, 'Restaurar • ' + file))}
        >
          {t('Aplicar ao arquivo', 'Apply file')}
        </Btn>
      </div>
    </div>
  )
  return (
    <Modal
      title={labels[dialog]}
      close={close}
      wide={!['compile', 'commands', 'layout', 'settings'].includes(dialog) || !!preview}
    >
      {anyDiff || (
        <>
          {dialog === 'screens' && <DisplaySettings a={a} />}
          {dialog === 'projects' && (
            <div className="stack">
              {!step ? (
                <>
                  <div className="row wrap">
                    {btn(Plus, t('Novo projeto', 'New project'), () => page('new'), { className: 'primary' })}
                    {btn(Upload, t('Importar ZIP', 'Import ZIP'), () => page('zip'))}
                    {btn(Copy, t('Duplicar', 'Duplicate'), () => {
                      page('copy')
                      name(p + ' 2')
                    })}
                    {btn(Download, t('Exportar ZIP', 'Export ZIP'), () => action(() => download()))}
                  </div>
                  <input
                    autoFocus
                    placeholder={t('Buscar projetos locais', 'Search local projects')}
                    value={q}
                    onChange={(e) => set(e.target.value)}
                  />
                  <div className="projectGrid">
                    {[...env.projects]
                      .sort((x, y) => +a.stars.includes(y) - +a.stars.includes(x))
                      .filter((n) => n.toLowerCase().includes(q.toLowerCase()))
                      .map((n) => (
                        <div key={n} className={'row card ' + (n === p ? 'selected' : '')}>
                          <button className="row grow" onClick={() => switchProject(n)}>
                            <FolderOpen size={18} />
                            <span className="truncate">{n}</span>
                          </button>
                          <Btn
                            icon={Star}
                            active={a.stars.includes(n)}
                            onClick={() =>
                              a.star(a.stars.includes(n) ? a.stars.filter((x) => x !== n) : [...a.stars, n])
                            }
                          />
                        </div>
                      ))}
                  </div>
                  <small>
                    {env.workspace} •{' '}
                    {t('As edições são salvas diretamente nas pastas.', 'Edits are saved to these folders.')}
                  </small>
                </>
              ) : (
                <>
                  {step === 'zip' && (
                    <>
                      <input
                        type="file"
                        accept=".zip"
                        onChange={(e) => {
                          const f = e.target.files?.[0]
                          load(f)
                          if (f) name(f.name.replace(/\.zip$/i, ''))
                        }}
                      />
                      <small>
                        {t(
                          'Use apenas projetos confiáveis. Pastas ocultas, build e formatos não aceitos ficam de fora.',
                          'Trusted projects only. Hidden folders, build and unsupported files are excluded.',
                        )}
                      </small>
                    </>
                  )}
                  <label>
                    {t('Nome da pasta', 'Folder name')}
                    <input autoFocus value={newName} onChange={(e) => name(e.target.value)} />
                  </label>
                  {step === 'new' && (
                    <label>
                      {t('Modelo local', 'Local template')}
                      <select value={template} onChange={(e) => choose(e.target.value)}>
                        <option value="">{t('Em branco', 'Blank')}</option>
                        {env.templates.map((n) => (
                          <option key={n} value={n}>
                            {n.toUpperCase()}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <div className="row end">
                    <Btn
                      onClick={() => {
                        page('')
                        load(undefined)
                      }}
                    >
                      {t('Voltar', 'Back')}
                    </Btn>
                    <Btn
                      className="primary"
                      disabled={lock || !newName || (step === 'zip' && !zip)}
                      onClick={() => action(create)}
                    >
                      {t('Criar projeto', 'Create project')}
                    </Btn>
                  </div>
                </>
              )}
            </div>
          )}
          {dialog === 'commands' && (
            <div className="stack">
              <input
                autoFocus
                placeholder={t('Pesquisar comandos ou arquivos…', 'Search commands or files…')}
                value={q}
                onChange={(e) => {
                  set(e.target.value)
                  select(0)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commands[index]?.[2]()
                  if (['ArrowUp', 'ArrowDown'].includes(e.key)) {
                    e.preventDefault()
                    const i = Math.max(
                      0,
                      Math.min(index + (e.key === 'ArrowDown' ? 1 : -1), commands.length - 1),
                    )
                    select(i)
                    document.getElementById('cmd' + i)?.scrollIntoView({ block: 'nearest' })
                  }
                }}
              />
              <div className="cmdList">
                {commands.map(([I, name, fn, k], i) => (
                  <button
                    id={'cmd' + i}
                    className={'row ' + (index === i ? 'selected' : '')}
                    key={i}
                    disabled={lock}
                    onClick={fn}
                  >
                    <I size={16} />
                    <span className="grow truncate">{name}</span>
                    {k && <kbd>Ctrl + {k}</kbd>}
                  </button>
                ))}
              </div>
            </div>
          )}
          {dialog === 'compile' && (
            <div className="stack">
              <label>
                {t('Arquivo principal', 'Main file')}
                <select value={a.pin} onChange={(e) => a.setMain(e.target.value)}>
                  <option value="">{t('Automático • seguir a aba', 'Automatic • follow tab')}</option>
                  {[...new Set<string>([...a.mains, ...texFiles(texts).map(([n]) => n)])].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
              <label>
                <small>
                  {t('Destino', 'Target')} • {main}
                </small>
                {t('Compilador', 'Compiler')}
                <select value={a.engine} onChange={(e) => a.setEngine(e.target.value)}>
                  {['pdfLaTeX', 'XeLaTeX', 'LuaLaTeX', 'Tectonic'].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
              {check(a.auto, a.automatic, t('Compilar automaticamente após salvar', 'Compile after saving'))}
              {check(
                a.docker,
                a.isolate,
                t('Isolar em Docker • lume-tex:local', 'Docker isolation • lume-tex:local'),
              )}
              {a.docker && (
                <small>
                  {t(
                    'Requer Docker em execução e a imagem local construída. Sem fallback para o sistema.',
                    'Requires Docker and prebuilt local image. No host fallback.',
                  )}
                </small>
              )}
              {check(a.quick, a.fast, t('Compilação rápida • uma passada', 'Fast build • single pass'))}
              {!a.docker && (
                <small>
                  {t(
                    'Use projetos confiáveis. Compilação local em cópia de trabalho, sem shell escape e sem .latexmkrc. Tectonic usa apenas o cache local.',
                    'Trusted projects only. Local staging copy, no shell escape or .latexmkrc. Tectonic requires a local cache.',
                  )}
                </small>
              )}
              <div className="row end">
                {btn(
                  RefreshCw,
                  t('Limpar e compilar', 'Clean build'),
                  run(() => a.build(true)),
                  { disabled: !main || a.busy },
                )}
                {btn(
                  Play,
                  t('Compilar', 'Compile'),
                  run(() => a.build()),
                  { className: 'primary', disabled: !main || a.busy },
                )}
              </div>
            </div>
          )}
          {['layout', 'settings'].includes(dialog) && (
            <div className="stack">
              <div className="seg">
                {[
                  ['general', t('Geral', 'General')],
                  ['keys', t('Atalhos', 'Shortcuts')],
                  ['snips', 'Snippets'],
                  ['mcp', 'MCP'],
                ].map(([id, v]) => (
                  <Btn key={id} active={tab === id} onClick={() => switchTab(id)}>
                    {v}
                  </Btn>
                ))}
              </div>
              {tab === 'general' && (
                <>
                  <div className="row">
                    <Btn icon={Sun} active={a.theme === 'light'} onClick={() => a.setTheme('light')}>
                      {t('Claro', 'Light')}
                    </Btn>
                    <Btn icon={Moon} active={a.theme === 'dark'} onClick={() => a.setTheme('dark')}>
                      {t('Escuro', 'Dark')}
                    </Btn>
                    <span className="grow" />
                    <input type="color" value={a.accent} onChange={(e) => a.color(e.target.value)} />
                  </div>
                  <label>
                    {t('Idioma', 'Language')}
                    <select value={a.lang} onChange={(e) => a.language(e.target.value)}>
                      <option value="pt">Português</option>
                      <option value="en">English</option>
                    </select>
                  </label>
                  <label>
                    {t('Fonte', 'Font size')} • {a.font}px
                    <input
                      type="range"
                      min={11}
                      max={24}
                      value={a.font}
                      onChange={(e) => a.setFont(+e.target.value)}
                    />
                  </label>
                  <Btn icon={Monitor} className="border" onClick={() => modal('screens')}>
                    {t('Telas e janelas', 'Displays & windows')}
                  </Btn>
                  {check(a.pdfVisible, a.showPdf, t('Painel PDF', 'PDF panel'))}
                  {check(!!a.side, (v) => a.panel(v ? 'files' : ''), t('Painel lateral', 'Sidebar'))}
                  {check(a.minimap, a.mapToggle, t('Minimapa do editor', 'Editor minimap'))}
                  <div className="row">
                    {btn(
                      Focus,
                      t('Concentração', 'Focus'),
                      run(() => a.concentrate(!a.focus)),
                    )}
                    {btn(Columns2, t('Restaurar layout', 'Reset layout'), () => {
                      a.windows.dock()
                      a.resize(49)
                      a.setW(218)
                      a.panel('files')
                      a.showPdf(true)
                      a.color('#6846e8')
                      a.setFont(14)
                    })}
                  </div>
                </>
              )}
              {tab === 'keys' && (
                <>
                  <select value={a.keys} onChange={(e) => a.keymap(e.target.value)}>
                    <option value="Padrão">{t('Padrão', 'Default')}</option>
                    <option>Vim</option>
                    <option>Emacs</option>
                  </select>
                  {Object.keys(a.hot).map((k) => (
                    <label key={k}>
                      {k} • Ctrl +
                      <input
                        value={a.hot[k]}
                        onKeyDown={(e) => {
                          e.preventDefault()
                          if (!['Shift', 'Control', 'Alt', 'Escape'].includes(e.key))
                            a.shortcuts({ ...a.hot, [k]: e.key })
                        }}
                        onChange={() => {}}
                      />
                    </label>
                  ))}
                  <small>
                    F12 • {t('Definição', 'Definition')} · Ctrl + F • {t('Busca', 'Search')} · Ctrl + S •{' '}
                    {t('Salvar', 'Save')}
                  </small>
                </>
              )}
              {tab === 'snips' && (
                <>
                  <small>
                    {t('Um por linha. Use \\n para pular linha.', 'One per line. Use \\n for line breaks.')}
                  </small>
                  <textarea rows={8} value={a.snippets} onChange={(e) => a.setSnippets(e.target.value)} />
                </>
              )}
              {tab === 'mcp' && (
                <>
                  <small>
                    {t(
                      'Servidor local via stdio, somente leitura, limitado ao projeto selecionado.',
                      'Read-only local stdio server scoped to this project.',
                    )}
                  </small>
                  <pre>{mcp}</pre>
                  {btn(Copy, t('Copiar configuração', 'Copy configuration'), () =>
                    navigator.clipboard.writeText(mcp),
                  )}
                </>
              )}
            </div>
          )}
          {dialog === 'history' && (
            <div className="stack">
              <div className="row">
                <input
                  placeholder={t('Nome do checkpoint', 'Checkpoint name')}
                  value={q}
                  onChange={(e) => set(e.target.value)}
                />
                <Btn
                  className="primary"
                  icon={Plus}
                  onClick={async () => {
                    await flush()
                    await post('checkpoint', { title: q || p })
                    set('')
                    versionsList()
                  }}
                >
                  Checkpoint
                </Btn>
              </div>
              {trash.map((r) => (
                <div key={r.to} className="row card">
                  <Trash2 size={16} />
                  <span className="grow">{r.name}</span>
                  <Btn
                    onClick={async () => {
                      await a.file('restore', r.name, { to: r.to })
                      versionsList()
                    }}
                  >
                    {t('Restaurar', 'Restore')}
                  </Btn>
                </div>
              ))}
              <small>
                {t(
                  'Versões dos textos antes de cada gravação. A restauração mantém os demais arquivos.',
                  'Text snapshots before writes. Restoring leaves other files intact.',
                )}
              </small>
              {history.map((h) => (
                <button
                  key={h.id}
                  className="card"
                  onClick={async () => {
                    const d = await post('history', { id: h.id })
                    show(h.names[0])
                    look(d)
                  }}
                >
                  <b>{h.title}</b>
                  <small>
                    {new Date(h.time).toLocaleString()} • {h.names.length} {t('arquivos', 'files')}
                  </small>
                </button>
              ))}
            </div>
          )}
          {dialog === 'drafts' && (
            <div className="stack">
              <small>
                {t(
                  'O navegador guardou alterações que não chegaram ao disco. Baixe uma cópia antes de descartar.',
                  'The browser kept edits not yet saved to disk. Download a copy before discarding.',
                )}
              </small>
              {a.recovery.map((r) => (
                <div key={r.name} className="stack">
                  <b>
                    {r.name} • {new Date(r.time).toLocaleString()}
                  </b>
                  {disk && <Diff before={disk.texts[r.name] || ''} after={r.text} />}
                  <div className="row end wrap">
                    <a
                      className="btn withText border"
                      href={'data:text/plain;charset=utf-8,' + encodeURIComponent(r.text)}
                      download={leaf(r.name)}
                    >
                      {t('Baixar cópia', 'Download draft')}
                    </a>
                    <Btn
                      onClick={async () => {
                        if (confirm(t('Descartar este rascunho?', 'Discard this draft?'))) {
                          await a.discard(r.name)
                          if (a.recovery.length === 1) {
                            close()
                            location.reload()
                          }
                        }
                      }}
                    >
                      {t('Descartar', 'Discard')}
                    </Btn>
                    {disk && (
                      <Btn
                        className="primary"
                        onClick={async () => {
                          if (
                            disk.versions[r.name] !== r.version &&
                            !confirm(
                              t(
                                'O arquivo mudou no disco. Usar o rascunho? O original entrará no histórico.',
                                'The file on disk changed. Restore draft and preserve current version in history?',
                              ),
                            )
                          )
                            return
                          await post('save', {
                            title: 'Recuperação',
                            changes: [{ name: r.name, text: r.text, version: disk.versions[r.name] ?? null }],
                          })
                          await a.discard(r.name)
                          location.reload()
                        }}
                      >
                        {t('Restaurar', 'Restore')}
                      </Btn>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
          {dialog === 'logs' && (
            <div className="stack">
              {active?.endsWith('.tex') && (
                <Btn
                  className="border"
                  icon={ClipboardCheck}
                  onClick={() => action(checkTex)}
                  disabled={lock}
                >
                  ChkTeX • {leaf(active)}
                </Btn>
              )}
              {issues.map((o, i) => (
                <button key={i} className="card" onClick={run(() => go(o.name, o.line))}>
                  <b>{o.msg}</b>
                  <small>
                    {o.name} {o.line}
                  </small>
                </button>
              ))}
              {log && (
                <>
                  <select value={index} onChange={(e) => select(+e.target.value)}>
                    {logs.map((r, i) => (
                      <option value={i} key={i}>
                        {r.ok ? '✓' : '×'} {new Date(r.time).toLocaleString()} • {r.main} • {r.engine} •{' '}
                        {r.duration} ms
                      </option>
                    ))}
                  </select>
                  <div className="row">
                    {btn(
                      Sparkles,
                      t('Analisar com IA', 'Analyze with AI'),
                      run(() =>
                        a.assist(
                          t(
                            'Explique a falha e proponha a correção mínima.',
                            'Explain the failure and propose a minimal fix.',
                          ),
                          { log, mode: 'edit', task: 'latex', scope: 'document' },
                        ),
                      ),
                    )}
                    <small>
                      {t('O log selecionado será incluído na pergunta.', 'Selected log will be attached.')}
                    </small>
                  </div>
                  <pre className="log">{log.log}</pre>
                </>
              )}
              {!issues.length && !log && t('Nenhum problema detectado.', 'No issues found.')}
            </div>
          )}
          {dialog === 'review' && (
            <div className="stack">
              <small>
                {t(
                  'Avaliação assistida, sem validação científica definitiva. Selecione Projeto no assistente para incluir os textos do trabalho.',
                  'Advisory review only. Select Project in the assistant to include project text.',
                )}
              </small>
              <div className="projectGrid">
                {topics.map((n) => (
                  <Btn
                    key={n}
                    className="border"
                    icon={ClipboardCheck}
                    onClick={run(() =>
                      a.assist(
                        t(
                          'Revise o material com foco em ' +
                            n +
                            '. Cite arquivo e trecho, classifique a severidade, separe erros verificáveis de sugestões e proponha um checklist.',
                          'Review for ' +
                            n +
                            '. Include file, excerpt, severity, verifiable errors vs suggestions and a checklist.',
                        ),
                        { scope: 'document', task: 'review', mode: 'consult' },
                      ),
                    )}
                  >
                    {n}
                  </Btn>
                ))}
              </div>
              <b>{t('Pendências do projeto', 'Project checklist')}</b>
              <form
                className="row"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (q) {
                    tasks([...todos, { text: q }])
                    set('')
                  }
                }}
              >
                <input
                  placeholder={t('Adicionar pendência', 'Add item')}
                  value={q}
                  onChange={(e) => set(e.target.value)}
                />
                <Btn icon={Plus} />
              </form>
              {todos.map((o, i) => (
                <div className="row" key={i}>
                  {check(
                    !!o.done,
                    (v) => tasks(todos.map((x, k) => (k === i ? { ...x, done: v } : x))),
                    o.text,
                  )}
                  <span className="grow" />
                  <Btn icon={Trash2} onClick={() => tasks(todos.filter((x, k) => k !== i))} />
                </div>
              ))}
            </div>
          )}
          {dialog === 'stats' && (
            <div className="stack">
              <strong>
                {a.wordCount} {t('palavras estimadas', 'estimated words')} • {a.pages} / {limit}{' '}
                {t('páginas', 'pages')}
              </strong>
              <label>
                {t('Limite de páginas', 'Page limit')}
                <input type="number" value={limit} min={1} onChange={(e) => goal(+e.target.value)} />
              </label>
              <progress value={a.pages} max={limit} />
              {a.pages > limit && <b className="danger">{t('Limite excedido', 'Page limit exceeded')}</b>}
              <small>
                {a.imgs.length} {t('imagens', 'images')} • {a.labels.length} labels • {a.refs.length}{' '}
                {t('referências', 'references')}
              </small>
              {a.outline.concat(a.commands).map((o, i) => (
                <button className="row card" key={i} onClick={run(() => go(o.name, o.line))}>
                  {o.value || o.command}
                  <span className="grow" />
                  <small>
                    {o.name} • {o.line}
                  </small>
                </button>
              ))}
            </div>
          )}
          {['figure', 'math', 'table', 'chart'].includes(dialog) && <Generator a={a} close={close} />}
          {dialog === 'data' && <DataLink a={a} close={close} />}
          {dialog === 'bib' && <Bibliography a={a} close={close} />}
        </>
      )}
    </Modal>
  )
}
