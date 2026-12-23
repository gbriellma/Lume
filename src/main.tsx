import React, { useEffect, useState, useRef, useMemo } from 'react'
import { createRoot } from 'react-dom/client'
import { EditorView } from '@codemirror/view'
import {
  Play,
  ChevronDown,
  Check,
  CloudCheck,
  CloudUpload,
  Star,
  PanelLeft,
  PanelRight,
  Square,
  Clock3,
  History,
  FileText,
  LayoutGrid,
  Settings2,
  BookOpen,
  BookOpenText,
  Files,
  Images,
  Search,
  Folder,
  FolderOpen,
  Plus,
  FilePlus2,
  FolderPlus,
  Upload,
  ChevronRight,
  ChevronUp,
  X,
  MoreHorizontal,
  Sparkles,
  Settings,
  Info,
  TriangleAlert,
  CircleX,
  CheckCircle2,
  SquareTerminal,
  Columns2,
  PanelLeftClose,
  PanelRightClose,
  AlignLeft,
  Radio,
  Focus,
  Keyboard,
  Command,
  Download,
  ArrowRightLeft,
  ArrowRightToLine,
  ArrowLeftToLine,
  FileCode2,
  BookMarked,
  ListTree,
  MessageCircle,
  Globe,
  ClipboardCheck,
  GitBranch,
  LoaderCircle,
  RefreshCw,
  ScanLine,
  Maximize,
  Sun,
  Moon,
  LibraryBig,
  Monitor,
  Image as Photo,
  HardDrive,
  Table2,
  TextSearch,
  ChartNoAxesCombined,
  Ellipsis,
  Trash2,
  PanelBottom,
  Book,
  ChevronsUpDown,
  SquarePen,
  FileStack,
  FileClock,
  ChevronLeft,
} from 'lucide-react'
import {
  analyse,
  api,
  url,
  usePref,
  Btn,
  Split,
  FileIcon,
  leaf,
  parent,
  isPdf,
  isImg,
  bytes,
  readData,
  texFiles,
} from './shared'
import { useWindows, Dock, Satellites } from './Windows'
import { Writer } from './Writer'
import { Code, Toolbar } from './Editor'
import { roots as findRoots, resolveRoot } from './roots'
import { Pdf } from './Pdf'
import { Dialogs } from './Dialogs'
import { ImageView } from './Images'
import { Assistant } from './Assistant'
import { backup, discard, drafts } from './drafts'
import '@fontsource-variable/inter/index.css'
import '@fontsource/jetbrains-mono/latin-400.css'
import '@fontsource/jetbrains-mono/latin-500.css'
import 'katex/dist/katex.min.css'
import './style.css'
import './panels.css'
import './extras.css'
const sample = 'Análise espectral'
const languages = { pt: 'Português', en: 'English' }
const blank = { files: [], dirs: [], versions: {}, texts: {} }
const clamp = (v, min, max) => Math.max(min, Math.min(max, v))
function App() {
  const [env, setEnv] = useState<any>({ projects: [], templates: [] }),
    [p, project] = usePref('project', sample),
    [lang, language] = usePref('lang', 'pt'),
    [theme, setTheme] = usePref('theme', 'light'),
    [accent, color] = usePref('accent', '#6846e8'),
    [stars, star] = usePref<string[]>('stars', []),
    [notice, setNotice] = useState('')
  const t = (pt, en) => (lang === 'pt' ? pt : en)
  const timer = useRef<any>(0)
  function toast(msg) {
    clearTimeout(timer.current)
    setNotice(msg)
    timer.current = setTimeout(() => setNotice(''), 5200)
  }
  async function init() {
    const r = await api('init')
    setEnv(r)
    if (!r.projects.includes(p) && r.projects.length) project(r.projects[0])
    return r
  }
  useEffect(() => {
    function error(e) {
      toast(e.reason?.message || String(e.reason))
      e.preventDefault()
    }
    window.addEventListener('unhandledrejection', error)
    init()
    return () => window.removeEventListener('unhandledrejection', error)
  }, [])
  useEffect(() => {
    document.documentElement.lang = lang
    document.title = p + ' • Lume'
    document.body.dataset.theme = theme
    document.body.style.setProperty('--accent', theme === 'dark' && accent === '#6846e8' ? '#aa94ff' : accent)
  }, [theme, lang, p, accent])
  return (
    <>
      {env.projects.includes(p) && (
        <Studio
          key={p}
          {...{
            p,
            project,
            env,
            init,
            lang,
            language,
            t,
            theme,
            setTheme,
            accent,
            color,
            stars,
            star,
            toast,
          }}
        />
      )}
      {notice && (
        <button className="toast" onClick={() => setNotice('')}>
          {notice}
          <X size={16} />
        </button>
      )}
    </>
  )
}
function Studio(props: any) {
  const { p, t, lang, language, env, theme, setTheme, stars, star, toast } = props
  const pref = (k, v) => usePref<any>(p + '.' + k, v)
  const [data, setData] = useState<any>(blank),
    [lastRoot, rememberRoot] = pref('main', ''),
    [pin, setMain] = pref('pinnedRoot', ''),
    [engine, setEngine] = pref('engine', 'pdfLaTeX'),
    [auto, automatic] = pref('auto', false),
    [quick, fast] = pref('quick', false),
    [docker, isolate] = pref('docker', false)
  const [active, select] = pref('active', ''),
    [tabs, setTabs] = pref('tabs', []),
    [side, panel] = usePref('side', 'files'),
    [sideW, setW] = usePref('width', 218),
    [outlineH, setH] = usePref('outline', 38),
    [ratio, resize] = usePref('ratio', 49),
    [pdfVisible, showPdf] = usePref('pdf', true),
    [fold, collapse] = pref('fold', ['secoes']),
    [struct, structure] = usePref('struct', true),
    [focus, concentrate] = useState(false)
  const [mobile, setMobile] = useState(innerWidth < 900),
    [mobilePane, pane] = useState('editor'),
    [visual, setVisual] = useState<any>(false),
    [pos, cursor] = useState({ line: 1, col: 1, from: 0, to: 0, text: '' }),
    [font, setFont] = usePref('font', 14),
    [keys, keymap] = usePref('keys', 'Padrão'),
    [snippets, setSnippets] = usePref(
      'snippets',
      'fig=\\begin{figure}\\n  \\centering\\n\\end{figure}\neq=\\begin{equation}\\n\\end{equation}',
    ),
    [hot, shortcuts] = usePref('hot', { compile: 'Enter', commands: 'k', assistant: 'j', focus: 'i' })
  const [dialog, modal] = useState(''),
    [menu, popup] = useState<any>(null),
    [job, compiling] = useState(''),
    [output, setOutput] = useState<any>({}),
    [point, target] = useState<any>(),
    [logs, log] = useState<any[]>([]),
    [pages, pageCount] = useState(0),
    [saving, status] = useState(''),
    [ai, chat] = useState(false),
    [hint, suggest] = useState(''),
    [image, pick] = useState(''),
    [drag, dragging] = useState(false),
    [search, query] = useState(''),
    [rx, regex] = useState(false),
    [replacement, replace] = useState(''),
    [ready, loaded] = useState(false),
    [filter, filterBy] = useState('sections')
  const writer = useRef<any>(null)
  const view = useRef<EditorView | null>(null),
    live = useRef<any>(blank),
    pending = useRef(new Set<string>()),
    writing = useRef(Promise.resolve()),
    saveTimer = useRef<any>(0),
    autoTimer = useRef<any>(0),
    fileInput = useRef<HTMLInputElement>(null),
    uploadDir = useRef(''),
    right = useRef<HTMLDivElement>(null),
    actions = useRef<any>(null),
    area = useRef<HTMLDivElement>(null)
  const mirror = useRef<any>(null),
    pen = useRef<any>(null)
  const windows = useWindows(p, t, toast, actions, chat, showPdf, setVisual)
  const floating = windows.frames
  useEffect(() => {
    if (dialog && Object.keys(floating).length) window.focus()
  }, [dialog])
  const [recovery, recover] = useState<any[]>([]),
    [lint, lintResults] = useState<any[]>([])
  const [requestedPage, requestPage] = useState<any>(null)
  const [minimap, mapToggle] = usePref('minimap', false)
  const { texts, files, dirs } = data
  useEffect(() => {
    if (!ready) return
    const tab = document.querySelector('.tab.current')
    tab?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [ready, active])
  const mains = useMemo(() => findRoots(texts), [texts])
  const main = useMemo(
    () => resolveRoot(texts, active, mains, pin, lastRoot),
    [texts, active, mains, pin, lastRoot],
  )
  const busy = !!job,
    pdf = output.main === main ? output.pdf : 0,
    prev = output.main === main && output.prev
  const requestNo = useRef(0),
    jobRef = useRef(''),
    queued = useRef<any>(null)
  useEffect(() => {
    if (main && ready) rememberRoot(main)
  }, [main, ready])
  const meta = useMemo(() => analyse(texts, main, files), [texts, main, files])
  const src = (name) => url('file', { p, name, v: files.find((f) => f.name === name)?.mtimeMs || 0 })
  const post = (task, b: any = {}, signal?: any) => api(task, { p, main, ...b }, signal)
  const hasText = Object.hasOwn(texts, active) && !isImg(active)
  function go(name, line?, col = 1) {
    if (!name) return
    if (line && mobile) pane('editor')
    select(name)
    setTabs((arr) => (arr.includes(name) ? arr : [...arr, name]))
    pane('editor')
    if (line)
      requestAnimationFrame(() => {
        if (writer.current) return writer.current.jump(line)
        const v = view.current
        if (!v) return
        const l = v.state.doc.line(clamp(line, 1, v.state.doc.lines)),
          anchor = Math.min(l.to, l.from + col - 1)
        v.dispatch({ selection: { anchor }, effects: EditorView.scrollIntoView(anchor, { y: 'center' }) })
        v.focus()
      })
  }
  function closeTab(name) {
    const rest = tabs.filter((n) => n !== name)
    setTabs(rest)
    if (name === active) select(rest.at(-1) || '')
  }
  async function refresh(next?, renamed?) {
    const d = await post('open')
    const valid = (n) => d.files.some((f) => f.name === n)
    if (pending.current.size) throw Error(t('Há edições pendentes', 'Pending edits'))
    live.current = d
    setData(d)
    if (!ready) {
      const unsaved = (await drafts(p)).filter((r) => {
        if (d.texts[r.name] === r.text) {
          discard(p, r.name)
          return false
        }
        return true
      })
      if (unsaved.length) {
        recover(unsaved)
        modal('drafts')
      }
    }
    const roots = findRoots(d.texts)
    if (pin && !valid(pin)) setMain(renamed === pin && next ? next : '')
    const root = valid(lastRoot) ? lastRoot : roots[0] || texFiles(d.texts)[0]?.[0] || ''
    const n = next || [active, root, d.files[0]?.name].find(valid) || ''
    const tabsNow = tabs.map((tab) => (tab === renamed ? next : tab)).filter(valid)
    if (!tabsNow.length && root === n && p === sample && d.texts['referencias.bib'])
      tabsNow.push(root, 'referencias.bib')
    if (n && !tabsNow.includes(n)) tabsNow.push(n)
    setTabs(tabsNow)
    select(n)
    loaded(true)
  }
  useEffect(() => {
    refresh()
    post('builds').then(log)
    const change = () => setMobile(innerWidth < 900)
    window.addEventListener('resize', change)
    const leave = (e) => {
      if (pending.current.size) {
        e.preventDefault()
        e.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', leave)
    return () => {
      window.removeEventListener('resize', change)
      window.removeEventListener('beforeunload', leave)
      clearTimeout(saveTimer.current)
      clearTimeout(autoTimer.current)
    }
  }, [])
  useEffect(() => {
    if (!ready || !main) return
    const id = ++requestNo.current
    pageCount(0)
    target(null)
    post('status').then((d) => {
      if (id !== requestNo.current) return
      setOutput({ ...d, main })
      if (!d.pdf && p === sample && main === 'main.tex' && !jobRef.current) build()
    })
    return () => {
      requestNo.current++
    }
  }, [main, ready])
  async function flush(title?) {
    clearTimeout(saveTimer.current)
    const op = writing.current
      .catch(() => {})
      .then(async () => {
        if (!pending.current.size) return
        const d = live.current,
          changes = [...pending.current].map((name) => ({
            name,
            text: d.texts[name],
            version: d.versions[name] ?? null,
          }))
        status('saving')
        try {
          const r = await post('save', { changes, title })
          Object.assign(live.current.versions, r.versions)
          for (const { name, text } of changes)
            if (live.current.texts[name] === text) {
              pending.current.delete(name)
              discard(p, name)
            }
          status(pending.current.size ? 'dirty' : '')
        } catch (err) {
          status('error')
          const copies = await drafts(p)
          recover(copies)
          if (copies.length) modal('drafts')
          throw err
        }
      })
    writing.current = op
    return op
  }
  function edit(name, text) {
    const liveText = live.current.texts
    if (liveText[name]?.includes('\r\n')) text = text.replace(/\r?\n/g, '\r\n')
    if (text === liveText[name]) return
    const d = { ...live.current, texts: { ...liveText, [name]: text } }
    live.current = d
    setData(d)
    pending.current.add(name)
    status('dirty')
    backup(p, name, text, d.versions[name] ?? null)
    clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => flush(), 850)
    clearTimeout(autoTimer.current)
    if (auto) autoTimer.current = setTimeout(() => build(false, true), 1950)
  }
  async function apply(changes, title, expected?: any) {
    if (!Object.keys(changes).length) return
    await flush()
    await post('checkpoint', { title })
    if (expected && Object.entries(expected).some(([n, s]) => (live.current.texts[n] ?? null) !== s))
      throw Error(t('O texto foi alterado durante a revisão', 'Text changed during review'))
    for (const [name, s] of Object.entries(changes)) edit(name, s)
    await flush(title)
    if (Object.keys(changes).some((n) => !files.find((f) => f.name === n))) await refresh()
    toast(t('Alterações salvas', 'Changes saved'))
  }
  async function build(clean = false, background = false) {
    if (!main) {
      modal('compile')
      return
    }
    if (jobRef.current) {
      queued.current = { main, run: () => build(clean, background) }
      if (!background) toast(t('Na fila', 'Queued') + ' • ' + main)
      return
    }
    jobRef.current = main
    clearTimeout(autoTimer.current)
    compiling(main)
    try {
      await flush()
      const result = await post('compile', { engine, quick, clean, docker })
      log((old) => [result, ...old.slice(0, 19)])
      if (actions.current.main !== main) return
      if (result.ok) {
        ++requestNo.current
        setOutput({ main, pdf: result.time, prev: !!pdf })
        if (!background) {
          showPdf(true)
          if (!mobile && innerWidth <= 1530 && !floating.pdf && !floating.ai) chat(false)
          if (mobile) pane('pdf')
          if (focus) concentrate(false)
        }
      } else if (!result.cancelled) modal('logs')
    } finally {
      jobRef.current = ''
      compiling('')
      const todo = queued.current
      queued.current = null
      if (todo) todo.run()
    }
  }
  function insert(text) {
    if (writer.current) return writer.current.insert(text)
    const v = view.current
    if (!v) {
      if (main) {
        go(main)
        requestAnimationFrame(() => {
          const v = view.current
          if (v) {
            const anchor = Math.max(0, v.state.doc.toString().lastIndexOf('\\end{document}'))
            v.dispatch({
              changes: { from: anchor, insert: text + '\n' },
              selection: { anchor: anchor + text.length },
            })
          }
        })
      }
      return
    }
    v.dispatch(v.state.replaceSelection(text))
    v.focus()
  }
  function wrap(cmd) {
    if (writer.current) return writer.current.format(cmd === 'textbf' ? 'bold' : 'italic')
    const v = view.current
    if (!v) return
    const r = v.state.selection.main
    insert('\\' + cmd + '{' + (v.state.sliceDoc(r.from, r.to) || t('texto', 'text')) + '}')
  }
  async function file(op, name, rest: any = {}) {
    await flush()
    await post('file', { op, name, ...rest })
    if (op === 'rename' && isImg(name)) {
      const changed = {}
      for (const [n, s] of texFiles(live.current.texts))
        if (s.includes('{' + name + '}')) changed[n] = s.replaceAll('{' + name + '}', '{' + rest.to + '}')
      if (
        Object.keys(changed).length &&
        confirm(t('Atualizar referências da imagem?', 'Update image references?'))
      )
        await apply(changed, 'Renomear figura')
    }
    await refresh(op === 'rename' && !dirs.includes(name) ? rest.to : op === 'new' ? name : null, name)
  }
  function make(folder = false, prefix = '') {
    const n = prompt(
      folder ? t('Nova pasta', 'New folder') : t('Novo arquivo', 'New file'),
      prefix + (folder ? '' : 'arquivo.tex'),
    )
    if (n) file(folder ? 'folder' : 'new', n)
  }
  async function upload(list: FileList, prefix = '', figureAfter = false) {
    if (!list.length) return
    await flush()
    let first = ''
    try {
      for (const f of Array.from(list)) {
        const n = prefix + (f.webkitRelativePath || f.name)
        await post('file', { name: n, op: 'upload', base64: await readData(f) })
        first ||= n
      }
    } finally {
      await refresh()
    }
    if (first && figureAfter && isImg(first)) figure(first)
  }
  function choose(prefix = '') {
    uploadDir.current = prefix
    fileInput.current?.click()
  }
  function figure(n = '') {
    pick(n || meta.imgs[0]?.name || '')
    modal('figure')
  }
  function assist(s = '', options: any = {}) {
    if (focus) concentrate(false)
    if (floating.ai) floating.ai.win.focus()
    else if (floating.visual || floating.logs) window.focus()
    suggest(s ? { prompt: s, ...options } : null)
    chat(true)
    pane('ai')
  }
  useEffect(() => {
    if (!ai && mobilePane === 'ai') pane('editor')
  }, [ai, mobilePane])
  useEffect(() => {
    if (mobile && mobilePane === 'files' && !side) panel('files')
  }, [mobile, mobilePane, side])
  function sidebar(s, open = false) {
    panel(!open && !mobile && side === s ? '' : s)
    pane('files')
  }
  function forward() {
    if (!pdf) return
    post('sync', { name: active, line: pos.line }).then((d) => {
      showPdf(true)
      pane('pdf')
      target(d)
      setTimeout(() => target(null), 3000)
    })
  }
  const inverse = (loc) =>
    post('sync', loc).then((d) => {
      if (live.current.texts[d.name]) go(d.name, d.line)
    })
  const compileIssues = useMemo(
    () =>
      Array.from(
        (logs.find((x) => x.main === main)?.log || '').matchAll(
          /^(?:\.\/)?([^\r\n:]+\.tex):(\d+):\s*(.+)$/gm,
        ),
        (m: any) => ({
          name: files.find((f) => f.name.endsWith(m[1]))?.name || main,
          line: +m[2],
          msg: m[3],
        }),
      ),
    [logs, files, main],
  )
  const issues = [...compileIssues, ...meta.issues, ...lint]
  const errors = issues.filter((i) => !i.info),
    info = issues.filter((i) => i.info)
  const params = {
    ...props,
    windows,
    ratio,
    saving,
    pen,
    ai,
    ...data,
    ...meta,
    issues,
    main,
    setMain,
    pin,
    mains,
    engine,
    setEngine,
    auto,
    automatic,
    quick,
    fast,
    docker,
    isolate,
    active,
    select,
    tabs,
    side,
    panel,
    go,
    modal,
    dialog,
    post,
    flush,
    edit,
    apply,
    refresh,
    live,
    build,
    busy,
    logs,
    view,
    writer,
    visual: /\.tex$/i.test(active) ? visual : false,
    setVisual: (next) => {
      if (next === true && floating.visual) {
        floating.visual.win.focus()
        return
      }
      const line = pos.line
      setVisual(next)
      if (line > 1) requestAnimationFrame(() => go(active, line, pos.col))
    },
    wrap,
    insert,
    cursor,
    pos,
    keys,
    keymap,
    font,
    setFont,
    snippets,
    setSnippets,
    hot,
    shortcuts,
    assist,
    hint,
    suggest,
    chat,
    figure,
    image,
    pick,
    src,
    choose,
    file,
    upload,
    make,
    prev,
    pdf,
    pageCount,
    requestedPage,
    openPage: (name, page) => {
      requestPage({ name, page, at: Date.now() })
      if (name.startsWith('@pdf/')) {
        const target = name.slice(5)
        go(target)
        showPdf(true)
        pane('pdf')
        if (innerWidth <= 1530 && !floating.ai && !floating.pdf) chat(false)
      } else go(name)
    },
    pages,
    forward,
    inverse,
    point,
    focus,
    concentrate,
    showPdf,
    pdfVisible,
    sideW,
    setW,
    resize,
    sidebar,
    query,
  }
  Object.assign(params, {
    minimap,
    mapToggle,
    recovery,
    lintResults,
    discard: async (name) => {
      await discard(p, name)
      recover((arr) => arr.filter((item) => item.name !== name))
    },
  })
  actions.current = params
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        const top = document.querySelectorAll<HTMLButtonElement>('.shade .modal header .btn')
        if (top.length) {
          e.preventDefault()
          e.stopPropagation()
          top[top.length - 1].click()
          return
        }
        if (menu) popup(null)
        else if (dialog) modal('')
        else if (focus) concentrate(false)
        else if (ai) chat(false)
        return
      }
      if (!(e.ctrlKey || e.metaKey) || document.querySelector('.inlineWriting')) return
      const k = e.key.toLowerCase(),
        cmd = Object.keys(hot).find((x) => hot[x].toLowerCase() === k)
      if (k === 's') flush().then(() => toast(t('Tudo salvo', 'All saved')))
      else if (cmd === 'compile') build()
      else if (cmd === 'commands' || k === 'p') modal('commands')
      else if (k === 'i' && writer.current && !dialog) return
      else if (cmd === 'focus') concentrate(!focus)
      else if (cmd === 'assistant') ai ? chat(false) : assist()
      else if (k === 'b' && !dialog) wrap('textbf')
      else if (e.shiftKey && k === 'f') sidebar('search')
      else return
      e.preventDefault()
      e.stopPropagation()
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  })
  const railItems: any[] = [
    ['files', Files, t('Arquivos', 'Files')],
    ['search', Search, t('Buscar', 'Search')],
    ['bib', BookOpen, t('Referências', 'References')],
    ['gallery', Images, t('Imagens', 'Images')],
    ['review', ClipboardCheck, t('Revisão', 'Review')],
    ['history', History, t('Histórico', 'History')],
  ]
  const folded = (n) => fold.includes(n),
    toggle = (n) => collapse(folded(n) ? fold.filter((x) => x !== n) : [...fold, n])
  function context(e, name = '') {
    e.preventDefault()
    e.stopPropagation()
    popup({ name, x: Math.min(innerWidth - 214, e.clientX), y: Math.min(innerHeight - 275, e.clientY) })
  }
  function tree(prefix = '') {
    const direct = (n: string) => parent(n) === prefix
    return [...dirs.filter(direct), ...files.map((f) => f.name).filter(direct)].map((n) => {
      const dir = dirs.includes(n),
        closed = folded(n),
        Icon = closed ? Folder : FolderOpen,
        Arrow = closed ? ChevronRight : ChevronDown
      return (
        <React.Fragment key={n}>
          <button
            className={'node ' + (active === n ? 'selected' : '')}
            title={n}
            style={{ paddingLeft: 8 + prefix.split('/').length * 12 + (dir ? -12 : 5) }}
            onClick={() => (dir ? toggle(n) : go(n))}
            onContextMenu={(e) => context(e, n)}
            draggable={!dir}
            onDragStart={(e) => {
              e.dataTransfer.setData('application/lume', n)
            }}
            onDragOver={(e) => {
              if (dir) e.preventDefault()
            }}
            onDrop={(e) => {
              if (dir) {
                e.preventDefault()
                e.stopPropagation()
                dragging(false)
                const f = e.dataTransfer.getData('application/lume')
                if (f && parent(f) !== n + '/') file('rename', f, { to: n + '/' + leaf(f) })
                else upload(e.dataTransfer.files, n + '/')
              }
            }}
          >
            {dir ? (
              <>
                <Arrow size={14} />
                <Icon className="folder" size={16} />
              </>
            ) : (
              <FileIcon name={n} img={src(n)} />
            )}
            <span className="truncate">{leaf(n)}</span>
            {n === main && <span className="mainDot" title={t('Arquivo principal', 'Main document')} />}
            <span role="button" className="dots" onClick={(e) => context(e, n)}>
              <Ellipsis size={15} />
            </span>
          </button>
          {dir && !closed && tree(n + '/')}
        </React.Fragment>
      )
    })
  }
  let hits: any[] = [],
    pattern,
    problem = ''
  if (search && side === 'search')
    try {
      pattern = new RegExp(rx ? search : search.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&'), 'gi')
      for (const [name, s] of Object.entries(texts) as any)
        for (const m of s.matchAll(pattern)) {
          if (hits.length >= 500) break
          const before = s.slice(0, m.index)
          hits.push({
            name,
            line: before.split('\n').length,
            col: m.index - before.lastIndexOf('\n'),
            text: s.slice(Math.max(0, m.index - 25), m.index + 50),
          })
        }
    } catch (e) {
      problem = String(e)
    }
  async function convertEps() {
    const name = active.replace(/\.eps$/i, '-eps.png')
    if (
      !confirm(
        t(
          'Criar uma cópia PNG via Ghostscript? Use somente arquivos confiáveis.',
          'Create a PNG with Ghostscript? Trusted files only.',
        ),
      )
    )
      return
    const r = await post('eps', { name: active })
    await file('new', name, { base64: r.base64 })
  }
  const leftVisible = !focus && side && (!mobile || mobilePane === 'files'),
    rightVisible =
      !floating.pdf &&
      !focus &&
      (mobile ? mobilePane === 'pdf' : pdfVisible && (!ai || floating.ai || innerWidth > 1530))
  const editorVisible = !mobile || mobilePane === 'editor' || focus
  const expand = () => {
    if (floating.pdf) {
      floating.pdf.win.focus()
      return
    }
    if (mobile) pane('pdf')
    else {
      if (ai && innerWidth <= 1530) chat(false)
      showPdf(!rightVisible)
    }
  }
  const nav = meta.outline.filter((o) => filter === 'all' || !['caption', 'equation'].includes(o.tag))
  const last = logs.find((l) => l.main === main)
  return (
    <main
      className={'app ' + (focus ? 'focus ' : '') + (mobile ? 'mobile' : '')}
      onDragOver={(e) => {
        e.preventDefault()
        if (e.dataTransfer.types.includes('Files')) dragging(true)
      }}
      onDragLeave={(e) => {
        if (!e.relatedTarget) dragging(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        dragging(false)
        upload(e.dataTransfer.files)
      }}
    >
      <input
        hidden
        type="file"
        multiple
        ref={fileInput}
        onChange={(e) => {
          if (e.target.files?.length) upload(e.target.files, uploadDir.current)
          e.currentTarget.value = ''
        }}
      />
      {!focus && (
        <header className="top">
          <button className="brand" onClick={() => modal('projects')}>
            <img src="/lume.svg" />
            <b>Lume</b>
          </button>
          <i />
          <button className="projectName" onClick={() => modal('projects')}>
            <span className="truncate">{p}</span>
            <ChevronDown size={15} />
          </button>
          <Btn
            className="desktop"
            label={t('Favorito', 'Favorite')}
            icon={Star}
            active={stars.includes(p)}
            onClick={() => star(stars.includes(p) ? stars.filter((n) => n !== p) : [...stars, p])}
          />
          <button className={'saved desktop ' + saving} onClick={() => flush()}>
            {saving ? <CloudUpload size={16} /> : <CloudCheck size={17} />}{' '}
            {saving === 'error'
              ? t('Conflito', 'Conflict')
              : saving
                ? t('Salvando', 'Saving')
                : t('Salvo', 'Saved')}
          </button>
          <span className="grow" />
          <Btn
            className="desktop"
            label={t('Histórico', 'History')}
            icon={History}
            size={18}
            onClick={() => modal('history')}
          />
          <Btn
            className="desktop"
            label={t('Layout', 'Layout')}
            icon={Columns2}
            size={18}
            onClick={() => modal('layout')}
          />
          <Btn
            className="desktop"
            label={t('Telas e janelas', 'Displays & windows')}
            active={!!Object.keys(floating).length}
            icon={Monitor}
            onClick={() => modal('screens')}
          >
            {t('Telas', 'Displays')}
            {!!Object.keys(floating).length && (
              <span className="windowBadge">{Object.keys(floating).length}</span>
            )}
          </Btn>
          <i className="desktop" />
          <Btn
            icon={Sparkles}
            active={ai}
            className="aiToggle"
            label={t('Assistente IA', 'AI assistant')}
            onClick={() => (floating.ai ? floating.ai.win.focus() : ai ? chat(false) : assist())}
          >
            <span>{t('Assistente IA', 'AI assistant')}</span>
          </Btn>
          <div className="compile">
            <button
              onClick={() => {
                if (job === main) {
                  queued.current = null
                  post('cancel')
                } else build()
              }}
              title={job === main ? t('Cancelar', 'Cancel') : main + ' • Ctrl + ' + hot.compile}
            >
              {job === main ? (
                <Square size={13} fill="currentColor" />
              ) : (
                <Play size={14} fill="currentColor" />
              )}
              <span>{job === main ? t('Cancelar', 'Cancel') : t('Compilar', 'Compile')}</span>
            </button>
            <button
              aria-label={t('Configurar compilação', 'Build settings')}
              onClick={() => modal('compile')}
            >
              <ChevronDown size={15} />
            </button>
          </div>
          <button
            className="avatar desktop"
            title={t('Preferências', 'Settings')}
            onClick={() => modal('settings')}
          >
            <Settings size={16} />
          </button>
        </header>
      )}
      <div className="workspace">
        {!focus && (
          <nav className="rail">
            {railItems.map(([s, I, label]) => (
              <Btn
                key={s}
                label={label}
                size={20}
                icon={I}
                active={side === s}
                onClick={() => (['bib', 'review', 'history'].includes(s) ? modal(s) : sidebar(s))}
              />
            ))}
            <span className="grow" />
            <Btn
              label={t('Paleta de comandos', 'Command palette')}
              icon={Command}
              size={19}
              onClick={() => modal('commands')}
            />
            <Btn
              label={t('Preferências', 'Settings')}
              icon={Settings}
              size={20}
              onClick={() => modal('settings')}
            />
          </nav>
        )}
        {leftVisible && (
          <aside className="side col" style={{ width: mobile ? '100%' : sideW }}>
            <div className="bar sideHead">
              <strong>{railItems.find((r) => r[0] === side)?.[2]}</strong>
              <span className="grow" />
              {side === 'files' && (
                <>
                  <Btn
                    size={16}
                    label={t('Novo arquivo', 'New file')}
                    icon={FilePlus2}
                    onClick={() => make()}
                  />
                  <Btn
                    size={16}
                    label={t('Nova pasta', 'New folder')}
                    icon={FolderPlus}
                    onClick={() => make(true)}
                  />
                </>
              )}
              <Btn
                size={16}
                label={t('Enviar arquivos', 'Upload files')}
                icon={Upload}
                onClick={() => choose()}
              />
            </div>
            {side === 'files' ? (
              <>
                <div className="tree grow" onContextMenu={(e) => context(e)}>
                  {tree()}
                </div>
                <div className="outline col" style={{ height: struct ? outlineH + '%' : 43 }}>
                  <Split
                    vertical
                    onChange={(d) =>
                      setH(clamp(outlineH - (d * 100) / (area.current?.clientHeight || 650), 13, 78))
                    }
                  />
                  <div className="bar">
                    <button className="row grow" onClick={() => structure(!struct)}>
                      {struct ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                      <strong>{t('Estrutura', 'Outline')}</strong>
                    </button>
                    <Btn
                      size={16}
                      active={filter === 'all'}
                      icon={ListTree}
                      label={t('Incluir figuras e equações', 'Include figures and equations')}
                      onClick={() => filterBy(filter === 'all' ? 'sections' : 'all')}
                    />
                  </div>
                  {struct && (
                    <div className="outlineList">
                      {nav.map((o, i) => (
                        <button
                          className={'ol ' + (o.tag === 'subsection' ? 'sub' : '')}
                          key={i}
                          title={o.value}
                          onClick={() => go(o.name, o.line)}
                        >
                          <span>
                            {o.tag === 'begin'
                              ? '¶'
                              : o.tag === 'caption'
                                ? '▧'
                                : o.tag === 'equation'
                                  ? 'Σ'
                                  : '#'}
                          </span>
                          <span className="truncate">
                            {o.tag === 'begin' ? t('Resumo', 'Abstract') : o.value}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </>
            ) : side === 'search' ? (
              <div className="stack search">
                <div className="row">
                  <input
                    autoFocus
                    placeholder={t('Buscar no projeto', 'Search project')}
                    value={search}
                    onChange={(e) => query(e.target.value)}
                  />
                  <Btn active={rx} onClick={() => regex(!rx)}>
                    .*
                  </Btn>
                </div>
                <input
                  placeholder={t('Substituir por', 'Replace with')}
                  value={replacement}
                  onChange={(e) => replace(e.target.value)}
                />
                <Btn
                  disabled={!hits.length}
                  className="border"
                  onClick={() => {
                    if (
                      pattern &&
                      confirm(t('Substituir em todos os arquivos?', 'Replace across all files?'))
                    ) {
                      const changed = {}
                      for (const [n, s] of Object.entries(texts) as any) {
                        const val = s.replace(pattern, replacement)
                        if (val !== s) changed[n] = val
                      }
                      apply(changed, 'Substituição global')
                    }
                  }}
                >
                  {t('Substituir tudo', 'Replace all')}
                </Btn>
                <small>{problem || hits.length + ' ' + t('resultados', 'results')}</small>
                {hits.map((h, i) => (
                  <button className="result" key={i} onClick={() => go(h.name, h.line, h.col)}>
                    <b>
                      {leaf(h.name)} • {h.line}
                    </b>
                    <div>{h.text}</div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="stack gallery">
                {meta.imgs.map((f) => (
                  <button
                    key={f.name}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData('application/lume', f.name)}
                    onClick={() => go(f.name)}
                  >
                    <img src={src(f.name)} />
                    <b>{leaf(f.name)}</b>
                    <small>{bytes(f.size)}</small>
                  </button>
                ))}
                <Btn icon={Plus} onClick={() => choose('figuras/')}>
                  {t('Adicionar', 'Add')}
                </Btn>
              </div>
            )}
            {!mobile && <Split onChange={(d) => setW(clamp(sideW + d, 175, 420))} />}
          </aside>
        )}
        <div className="area" ref={area}>
          {editorVisible && (
            <section
              className="editor col"
              style={{ width: rightVisible ? ratio + '%' : undefined }}
              onDropCapture={(e) => {
                const n = e.dataTransfer.getData('application/lume')
                if (n || e.dataTransfer.files.length) {
                  e.preventDefault()
                  e.stopPropagation()
                  dragging(false)
                  writer.current?.drop(e.clientX, e.clientY)
                  const v = view.current,
                    i = v?.posAtCoords({ x: e.clientX, y: e.clientY })
                  if (i != null) v?.dispatch({ selection: { anchor: i } })
                  if (n) isImg(n) ? figure(n) : insert('\\input{' + n + '}')
                  else upload(e.dataTransfer.files, '', true)
                }
              }}
            >
              <div className="tabbar">
                <div className="tabs">
                  {tabs.map((n) => (
                    <div
                      className={'tab ' + (active === n ? 'current' : '')}
                      key={n}
                      onContextMenu={(e) => context(e, n)}
                    >
                      <button onClick={() => go(n)} title={n}>
                        <FileIcon name={n} size={15} />
                        <span className="truncate">{leaf(n)}</span>
                      </button>
                      <Btn
                        label={t('Fechar ', 'Close ') + n}
                        size={14}
                        icon={X}
                        onClick={() => closeTab(n)}
                      />
                    </div>
                  ))}
                  <Btn icon={Plus} label={t('Novo arquivo', 'New file')} onClick={() => make()} />
                </div>
                <span className="grow" />
                <Btn
                  icon={focus ? MinimizeIcon : Focus}
                  label={t('Modo de concentração', 'Focus mode')}
                  onClick={() => concentrate(!focus)}
                />
                {!focus && !mobile && (
                  <Btn
                    icon={rightVisible ? PanelRightClose : PanelRight}
                    label={t('Alternar PDF', 'Toggle PDF')}
                    onClick={expand}
                  />
                )}
              </div>
              {hasText ? (
                <>
                  <Toolbar a={params} />
                  {params.visual === true ? <Writer a={params} key={active} /> : <Code a={params} />}
                </>
              ) : !active ? (
                <div className="empty">
                  <FileText />
                  <Btn onClick={() => (main ? go(main) : make())}>
                    {main || t('Criar arquivo', 'Create file')}
                  </Btn>
                </div>
              ) : isImg(active) ? (
                <ImageView key={active} a={params} />
              ) : isPdf(active) ? (
                <Pdf key={active} embedded a={params} src={src(active)} />
              ) : (
                <div className="empty">
                  {active}
                  {/\.eps$/i.test(active) && (
                    <Btn className="primary" onClick={convertEps}>
                      {t('Converter para PNG', 'Convert to PNG')}
                    </Btn>
                  )}
                  <a href={src(active)} download>
                    {t('Baixar original', 'Download original')}
                  </a>
                </div>
              )}
              {rightVisible && (
                <Split
                  onChange={(d) => resize(clamp(ratio + (d * 100) / area.current!.clientWidth, 25, 75))}
                />
              )}
              {(rightVisible || floating.pdf) && pdf > 0 && hasText && (
                <button className="sync" title={t('Localizar no PDF', 'Locate in PDF')} onClick={forward}>
                  <ArrowRightToLine size={14} />
                </button>
              )}
            </section>
          )}
          <Dock a={params} id="pdf">
            {(rightVisible || floating.pdf) && (
              <div className="right" ref={right}>
                {!!pdf && last && !last.ok && job !== main && (
                  <button className="stalePdf" onClick={() => modal('logs')}>
                    <TriangleAlert size={15} />
                    <span>
                      {last.cancelled
                        ? t('Compilação cancelada', 'Build cancelled')
                        : t('Falha ao compilar', 'Build failed')}{' '}
                      · {t('Exibindo o último PDF válido', 'Showing last successful PDF')}
                    </span>
                    <strong>{t('Ver log', 'View log')}</strong>
                  </button>
                )}
                {pdf ? (
                  <Pdf key={main} a={params} src={url('pdf', { p, main, v: pdf })} />
                ) : (
                  <div className="empty">
                    {job === main ? (
                      <>
                        <LoaderCircle className="spin" />
                        <span>
                          {t('Compilando', 'Compiling')} · {job}
                        </span>
                      </>
                    ) : (
                      <>
                        <FileText size={40} />
                        <b>{main || t('Prévia do documento', 'Document preview')}</b>
                        <Btn className="primary" icon={Play} onClick={() => build()}>
                          {t('Compilar', 'Compile')}
                        </Btn>
                      </>
                    )}
                  </div>
                )}
              </div>
            )}
          </Dock>
        </div>
        <Dock a={params} id="ai">
          <Assistant
            a={params}
            visible={!!floating.ai || (ai && !focus && (!mobile || mobilePane === 'ai'))}
          />
        </Dock>
        <Satellites a={params} mirror={mirror} />
      </div>
      {!focus && (
        <footer>
          {mobile ? (
            <>
              {[
                ['files', Files],
                ['search', Search],
                ['editor', FileCode2],
                ['pdf', FileText],
                ['ai', Sparkles],
                ['settings', Settings],
              ].map(([id, Icon]: any) => (
                <Btn
                  key={id}
                  icon={Icon}
                  label={id}
                  active={mobilePane === id}
                  onClick={() =>
                    id === 'settings'
                      ? modal('commands')
                      : id === 'ai'
                        ? assist()
                        : ['files', 'search'].includes(id)
                          ? sidebar(id)
                          : pane(id)
                  }
                />
              ))}
            </>
          ) : (
            <>
              <button onClick={() => modal('logs')}>
                <CircleX size={14} />
                {errors.length}
                <TriangleAlert size={14} />
                {info.length}
              </button>
              <i />
              <button onClick={() => modal('logs')} className="buildState">
                {busy ? (
                  <LoaderCircle className="spin" size={14} />
                ) : last?.ok ? (
                  <CheckCircle2 size={14} className="good" />
                ) : (
                  <SquareTerminal size={14} />
                )}{' '}
                {busy
                  ? job === main
                    ? t('Compilando…', 'Compiling…')
                    : t('Compilando ', 'Compiling ') + leaf(job)
                  : last?.ok
                    ? t('Compilado', 'Compiled') + ' • ' + (last.duration / 1000).toFixed(1) + ' s'
                    : last
                      ? t('Ver log', 'View log')
                      : t('Compilação', 'Build')}
              </button>
              <span className="grow" />
              <button className="rootName" title={main} onClick={() => modal('compile')}>
                <FileText size={13} />
                <span className="truncate">
                  {pin ? t('Fixo', 'Pinned') : t('Auto', 'Auto')} · {main}
                </span>
              </button>
              <i />
              <button onClick={() => modal('stats')}>
                {meta.wordCount} {t('palavras', 'words')}
              </button>
              <i />
              <button
                onClick={() => {
                  const l = prompt(t('Ir para linha', 'Go to line'))
                  if (l) go(active, +l)
                }}
              >
                Ln {pos.line}, Col {pos.col}
              </button>
              <i />
              <span>UTF-8</span>
              <i />
              <button onClick={() => modal('compile')}>
                {engine}
                <ChevronDown size={13} />
              </button>
              <button title="Language" onClick={() => language(lang === 'pt' ? 'en' : 'pt')}>
                <Globe size={13} />
                {lang.toUpperCase()}
              </button>
            </>
          )}
        </footer>
      )}
      {menu && (
        <>
          <div
            className="dismiss"
            onClick={() => popup(null)}
            onContextMenu={(e) => {
              e.preventDefault()
              popup(null)
            }}
          />
          <div className="pop" style={{ left: menu.x, top: menu.y }} onClick={() => popup(null)}>
            {menu.name ? (
              <>
                <strong className="truncate">{leaf(menu.name)}</strong>
                {dirs.includes(menu.name) ? (
                  <>
                    <Btn icon={Plus} onClick={() => make(false, menu.name + '/')}>
                      {t('Novo arquivo', 'New file')}
                    </Btn>
                    <Btn icon={Upload} onClick={() => choose(menu.name + '/')}>
                      {t('Enviar', 'Upload')}
                    </Btn>
                  </>
                ) : (
                  <>
                    <Btn icon={FileText} onClick={() => go(menu.name)}>
                      {t('Abrir', 'Open')}
                    </Btn>
                    {/\.tex$/i.test(menu.name) && (
                      <Btn icon={Star} onClick={() => setMain(menu.name)}>
                        {t('Definir como principal', 'Set as main')}
                      </Btn>
                    )}
                    {isImg(menu.name) && (
                      <Btn icon={Photo} onClick={() => figure(menu.name)}>
                        {t('Inserir figura', 'Insert figure')}
                      </Btn>
                    )}
                    <a href={src(menu.name)} download={leaf(menu.name)}>
                      <Download size={16} />
                      {t('Baixar', 'Download')}
                    </a>
                  </>
                )}
                <Btn
                  icon={SquarePen}
                  onClick={() => {
                    const n = prompt(t('Renomear ou mover', 'Rename or move'), menu.name)
                    if (n && n !== menu.name) file('rename', menu.name, { to: n })
                  }}
                >
                  {t('Renomear', 'Rename')}
                </Btn>
                <Btn
                  className="danger"
                  icon={Trash2}
                  onClick={() => {
                    if (confirm(t('Mover para a lixeira?', 'Move to trash?'))) file('trash', menu.name)
                  }}
                >
                  {t('Mover para a lixeira', 'Move to trash')}
                </Btn>
              </>
            ) : (
              <>
                <Btn icon={FilePlus2} onClick={() => make()}>
                  {t('Novo arquivo', 'New file')}
                </Btn>
                <Btn icon={FolderPlus} onClick={() => make(true)}>
                  {t('Nova pasta', 'New folder')}
                </Btn>
                <Btn icon={Trash2} onClick={() => modal('history')}>
                  {t('Lixeira', 'Trash')}
                </Btn>
              </>
            )}
          </div>
        </>
      )}
      {dialog && <Dialogs key={dialog} a={params} />}
      {drag && <div className="drag">{t('Solte para importar', 'Drop to import')}</div>}
    </main>
  )
}
const MinimizeIcon = Maximize
createRoot(document.getElementById('root')!).render(<App />)
