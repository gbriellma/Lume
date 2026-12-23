import React, { useEffect, useLayoutEffect, useState, useRef } from 'react'
import { createPortal } from 'react-dom'
import {
  AppWindow,
  FileText,
  PenLine,
  Sparkles,
  Library,
  Terminal,
  Monitor,
  ArrowDownLeft,
  ArrowUpRight,
  Maximize,
  Play,
  Minimize2,
  Columns2,
  ChevronRight,
  Check,
  Trash2,
  Save,
  Plus,
  BookOpen,
  Image as Photo,
  PanelLeft,
  PanelRight,
  PanelsTopLeft,
} from 'lucide-react'
import { Btn, usePref, leaf, Modal } from './shared'
import { Writer } from './Writer'
import { Pdf } from './Pdf'
import './windows.css'

const spec = (t) => ({
  pdf: [
    FileText,
    'PDF',
    t('Acompanhe a compilação e navegue até o código.', 'Follow builds and jump to source.'),
    880,
    910,
  ],
  visual: [
    PenLine,
    t('Editor visual', 'Visual editor'),
    t('Edite o mesmo texto junto com o código.', 'Edit the same text alongside source.'),
    820,
    880,
  ],
  ai: [
    Sparkles,
    t('Assistente IA', 'AI assistant'),
    t('Converse, revise e aprove sugestões.', 'Chat, review and approve edits.'),
    540,
    850,
  ],
  library: [
    Library,
    t('Biblioteca', 'Library'),
    t('Consulte artigos, imagens e referências.', 'Read papers, inspect images and cite sources.'),
    760,
    820,
  ],
  logs: [
    Terminal,
    t('Compilação', 'Build'),
    t('Veja problemas, estrutura e logs ao vivo.', 'Follow issues, outline and live logs.'),
    610,
    720,
  ],
})
type Frame = { win: Window; host: HTMLElement; id: string }
function geometry(w: Window) {
  return { left: w.screenX, top: w.screenY, width: w.outerWidth, height: w.outerHeight }
}
function alive(f: Frame) {
  try {
    return !f.win.closed && f.win.document === f.host.ownerDocument && f.host.isConnected
  } catch {
    return false
  }
}
export function useWindows(p, t, toast, actions, chat, showPdf, setVisual) {
  const live = useRef<Record<string, Frame>>({})
  const [frames, render] = useState<Record<string, Frame>>({})
  const [presets, savePresets] = usePref<any[]>(p + '.displays', [])
  const [screens, detect] = useState<any[]>([])
  const [display, choose] = useState('')
  const entries = spec(t)
  const storage = 'lume.' + p + '.positions'
  function positions() {
    try {
      return JSON.parse(localStorage.getItem(storage) || '{}')
    } catch {
      return {}
    }
  }
  function remember() {
    const last = positions()
    for (const [k, f] of Object.entries(live.current))
      if (alive(f) && f.win.outerWidth > 200) last[k] = geometry(f.win)
    try {
      localStorage.setItem(storage, JSON.stringify(last))
    } catch {}
  }
  function close(id: string) {
    const frame = live.current[id]
    if (!frame) return
    remember()
    delete live.current[id]
    render({ ...live.current })
    if (alive(frame)) frame.win.close()
    if (id === 'ai') chat(true)
    if (id === 'pdf') showPdf(true)
  }
  function dock() {
    Object.keys(live.current).forEach(close)
  }
  function move(id, rect) {
    const f = live.current[id]
    if (!f || !alive(f)) return
    try {
      f.win.resizeTo(rect.width, rect.height)
      f.win.moveTo(rect.left, rect.top)
      f.win.focus()
    } catch {}
  }
  function tile(id, mode) {
    const f = live.current[id]
    if (!f || !alive(f)) return
    const s = screens.find((x) => x.id === display) || f.win.screen
    const margin = 6
    const col = Math.round(s.availWidth / 2)
    move(id, {
      left: (s.availLeft || 0) + margin + (mode === 'right' ? col : 0),
      top: (s.availTop || 0) + margin,
      width: (mode === 'full' ? s.availWidth : col) - margin * 2,
      height: s.availHeight - margin * 2,
    })
  }
  function open(id: string, saved?: any) {
    if (!Object.hasOwn(entries, id)) return
    const prev = live.current[id]
    const [, label, , width, height] = entries[id]
    const monitor = screens.find((x) => x.id === display)
    const rect =
      saved ||
      (monitor
        ? {
            left: monitor.availLeft + 20,
            top: monitor.availTop + 30,
            width: Math.min(width, monitor.availWidth - 40),
            height: Math.min(height, monitor.availHeight - 60),
          }
        : positions()[id])
    if (prev && alive(prev)) {
      if (rect && (monitor || saved)) move(id, rect)
      prev.win.focus()
      return true
    }
    const dim = rect || { width, height }
    const features = Object.entries(dim)
      .filter(([k, v]) => ['width', 'height', 'left', 'top'].includes(k) && Number.isFinite(v))
      .map(([k, v]) => k + '=' + v)
      .join(',')
    const win = window.open('', '_blank', 'popup=yes,resizable=yes,scrollbars=yes,' + features)
    if (!win) {
      toast(
        t('Permita janelas pop-up para o Lume e tente novamente.', 'Allow pop-ups for Lume and try again.'),
      )
      return false
    }
    const doc = win.document
    doc.title = label + ' · ' + p + ' · Lume'
    const base = doc.createElement('base')
    base.href = location.href
    doc.head.append(base)
    for (const node of document.head.querySelectorAll(
      'style,link[rel=stylesheet],link[rel=icon],meta[name=viewport]',
    ))
      doc.head.append(node.cloneNode(true))
    doc.body.className = 'lumeWindow'
    const host = doc.createElement('div')
    host.className = 'windowRoot col'
    doc.body.append(host)
    const frame = { win, host, id }
    live.current[id] = frame
    win.addEventListener('pagehide', () => {
      if (live.current[id] === frame) {
        delete live.current[id]
        render({ ...live.current })
        if (id === 'ai') chat(true)
        if (id === 'pdf') showPdf(true)
      }
    })
    win.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Escape') {
          const btns = doc.querySelectorAll<HTMLButtonElement>('.shade header .btn')
          btns[btns.length - 1]?.click()
        }
        if (!(e.ctrlKey || e.metaKey)) return
        const key = e.key.toLowerCase(),
          a = actions.current
        if (key === 's') {
          e.preventDefault()
          a.flush()
        } else if (key === a.hot.compile.toLowerCase()) {
          e.preventDefault()
          a.build()
        } else if (key === a.hot.assistant.toLowerCase()) {
          e.preventDefault()
          a.assist()
        }
      },
      true,
    )
    win.addEventListener('unhandledrejection', (e) => {
      e.preventDefault()
      toast(e.reason?.message || String(e.reason))
    })
    if (id === 'ai') chat(true)
    if (id === 'pdf') showPdf(true)
    if (id === 'visual') setVisual(false)
    render({ ...live.current })
    return true
  }
  async function monitors() {
    try {
      const result = await (window as any).getScreenDetails()
      detect(
        result.screens.map((s, i) => ({
          id: String(i),
          label: s.label || t('Tela ', 'Display ') + (i + 1),
          availWidth: s.availWidth,
          availHeight: s.availHeight,
          availLeft: s.availLeft,
          availTop: s.availTop,
        })),
      )
    } catch {
      toast(
        t(
          'Não foi possível detectar telas. Arraste a janela manualmente.',
          'Cannot detect displays. Drag the window manually.',
        ),
      )
    }
  }
  function capture(name) {
    remember()
    const settings = positions(),
      a = actions.current
    const layout = {
      name,
      ai: a.ai,
      ratio: a.ratio,
      side: a.side,
      width: a.sideW,
      pdf: a.pdfVisible,
      visual: a.visual,
      panels: Object.fromEntries(Object.keys(live.current).map((id) => [id, settings[id]])),
    }
    savePresets([layout, ...presets.filter((x) => x.name !== name)].slice(0, 12))
  }
  function restore(layout) {
    const a = actions.current
    Object.keys(live.current)
      .filter((id) => !Object.hasOwn(layout.panels, id))
      .forEach(close)
    chat(!!layout.ai || !!layout.panels.ai)
    a.resize(layout.ratio)
    a.setW(layout.width)
    a.panel(layout.side)
    a.showPdf(layout.pdf)
    setVisual(layout.panels.visual ? false : layout.visual)
    for (const [id, rect] of Object.entries(layout.panels)) open(id, rect)
  }
  useEffect(() => {
    const poll = window.setInterval(() => {
      for (const [id, f] of Object.entries(live.current)) if (!alive(f)) close(id)
      if (Object.keys(live.current).length) remember()
    }, 1200)
    const cleanup = () => {
      remember()
      const all = Object.values(live.current)
      live.current = {}
      for (const f of all) if (alive(f)) f.win.close()
    }
    window.addEventListener('pagehide', cleanup)
    return () => {
      clearInterval(poll)
      window.removeEventListener('pagehide', cleanup)
      cleanup()
    }
  }, [])
  return {
    entries,
    frames,
    tile,
    open,
    close,
    dock,
    monitors,
    screens,
    display,
    choose,
    capture,
    presets,
    savePresets,
    restore,
    move,
  }
}

export function DisplaySettings({ a }: any) {
  const { windows: w, t } = a
  const [name, type] = useState('')
  const has = Object.keys(w.frames).length
  return (
    <div className="stack screenSettings">
      <div className="screenHero">
        <div className="screenSketch">
          <div />
          <div />
          <div />
        </div>
        <div>
          <b>{t('Um projeto, várias telas', 'One project, multiple displays')}</b>
          <p>
            {t(
              'Separe os painéis e arraste cada janela até o monitor desejado. Mantenha a janela principal aberta.',
              'Detach panels and drag each window to a display. Keep the main window open.',
            )}
          </p>
        </div>
      </div>
      <div className="row">
        {'getScreenDetails' in window && (
          <Btn icon={Monitor} className="border" onClick={w.monitors}>
            {t('Detectar telas', 'Detect displays')}
          </Btn>
        )}
        {!!w.screens.length && (
          <select value={w.display} onChange={(e) => w.choose(e.target.value)}>
            <option value="">{t('Última posição', 'Last position')}</option>
            {w.screens.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label} · {s.availWidth} × {s.availHeight}
              </option>
            ))}
          </select>
        )}
        <span className="grow" />
        <Btn icon={Minimize2} disabled={!has} onClick={w.dock}>
          {t('Reunir tudo', 'Dock all')}
        </Btn>
      </div>
      <div className="screenChoices">
        {Object.entries(w.entries).map(([id, [Icon, label, desc]]: any) => {
          const f = w.frames[id]
          return (
            <div className="row" key={id}>
              <span className="windowIcon">
                <Icon size={19} />
              </span>
              <div className="grow">
                <strong>{label}</strong>
                <small>{desc}</small>
              </div>
              {f && (
                <div className="row snapControls">
                  <Btn
                    label={t('Metade esquerda', 'Left half') + ' · ' + label}
                    icon={PanelLeft}
                    onClick={() => w.tile(id, 'left')}
                  />
                  <Btn
                    label={t('Ocupar tela', 'Fill display') + ' · ' + label}
                    icon={AppWindow}
                    onClick={() => w.tile(id, 'full')}
                  />
                  <Btn
                    label={t('Metade direita', 'Right half') + ' · ' + label}
                    icon={PanelRight}
                    onClick={() => w.tile(id, 'right')}
                  />
                </div>
              )}
              {f && (
                <Btn
                  label={t('Recolher ', 'Dock ') + label}
                  icon={ArrowDownLeft}
                  onClick={() => w.close(id)}
                />
              )}
              <Btn
                className={f ? 'soft' : 'border'}
                label={(f ? t('Mostrar ', 'Show ') : t('Separar ', 'Detach ')) + label}
                icon={f ? Monitor : ArrowUpRight}
                onClick={() => w.open(id)}
              >
                {f ? (w.display ? t('Mover', 'Move') : t('Mostrar', 'Show')) : t('Separar', 'Detach')}
              </Btn>
            </div>
          )
        })}
      </div>
      <strong>{t('Disposições salvas', 'Saved layouts')}</strong>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault()
          if (name.trim()) {
            w.capture(name.trim())
            type('')
          }
        }}
      >
        <input
          className="grow"
          maxLength={44}
          placeholder={t('Ex. Escrita em duas telas', 'E.g. Dual-screen writing')}
          value={name}
          onChange={(e) => type(e.target.value)}
        />
        <Btn icon={Save} className="primary" disabled={!name.trim()}>
          {t('Salvar', 'Save')}
        </Btn>
      </form>
      {w.presets.map((x) => (
        <div key={x.name} className="row layoutSaved">
          <button className="grow" onClick={() => w.restore(x)}>
            {x.name}
            <small>
              {Object.keys(x.panels)
                .map((k) => w.entries[k]?.[1])
                .join(' · ') || t('Janela única', 'One window')}
            </small>
          </button>
          <Btn icon={Play} label={t('Restaurar ', 'Restore ') + x.name} onClick={() => w.restore(x)} />
          <Btn
            label={t('Excluir', 'Delete')}
            icon={Trash2}
            onClick={() => w.savePresets(w.presets.filter((y) => x !== y))}
          />
        </div>
      ))}
      <small>
        {t(
          'Alguns navegadores pedem permissão para abrir várias janelas. Se necessário, separe os painéis restantes um por vez.',
          'Some browsers require permission for multiple windows. If needed, detach the remaining panels individually.',
        )}
      </small>
    </div>
  )
}

function Header({ a, id }: any) {
  const { windows: w, t } = a
  const [Icon, label] = w.entries[id]
  const child = w.frames[id].win
  return (
    <div className="windowTop row">
      <Icon size={18} />
      <b>{label}</b>
      <span className="grow truncate">{id === 'visual' ? a.active : a.main || a.p}</span>
      {a.busy ? (
        <small>{t('Compilando…', 'Compiling…')}</small>
      ) : (
        <Btn label={t('Compilar', 'Compile')} icon={Play} onClick={() => a.build()} />
      )}
      <Btn
        icon={Maximize}
        label={t('Tela cheia', 'Fullscreen')}
        onClick={() =>
          child.document.fullscreenElement
            ? child.document.exitFullscreen()
            : child.document.documentElement.requestFullscreen()
        }
      />
      <Btn icon={ArrowDownLeft} label={t('Reintegrar', 'Dock')} onClick={() => w.close(id)}>
        {t('Reunir', 'Dock')}
      </Btn>
    </div>
  )
}

export function Dock({ a, id, children }: any) {
  // Keep the mounted chat and PDF viewer when their DOM container moves between documents.
  const place = useRef<HTMLDivElement>(null)
  const [holder] = useState(() => document.createElement('div'))
  const f = a.windows.frames[id]
  useLayoutEffect(() => {
    holder.className = 'dockSlot'
    const dest = f?.host || place.current
    dest?.append(holder)
    return () => {
      holder.remove()
    }
  }, [f])
  return (
    <>
      <div ref={place} style={{ display: 'contents' }} />
      {f && createPortal(<Header a={a} id={id} />, f.host, 'bar')}
      {createPortal(children, holder)}
    </>
  )
}
export function Satellites({ a, mirror }: any) {
  const { windows: w, active, t } = a
  useLayoutEffect(() => {
    for (const frame of Object.values(w.frames) as Frame[]) {
      if (!alive(frame)) continue
      const doc = frame.host.ownerDocument
      doc.body.dataset.theme = a.theme
      doc.documentElement.lang = a.lang
      doc.body.style.setProperty(
        '--accent',
        a.theme === 'dark' && a.accent === '#6846e8' ? '#aa94ff' : a.accent,
      )
      doc.title =
        w.entries[frame.id][1] + ' · ' + (frame.id === 'visual' ? active : a.main || a.p) + ' · Lume'
    }
  }, [w.frames, a.theme, a.accent, a.lang, a.main, active])
  return (
    <>
      {['visual', 'library', 'logs'].map((id) => {
        const frame = w.frames[id]
        if (!frame) return null
        return createPortal(
          <>
            <Header a={a} id={id} />
            {id === 'visual' ? (
              /\.tex$/i.test(active) && Object.hasOwn(a.texts, active) ? (
                <Writer
                  key={active}
                  a={{
                    ...a,
                    writer: mirror,
                    secondary: true,
                    cursor: (pos) => {
                      if (frame.win.document.hasFocus()) a.cursor(pos)
                    },
                  }}
                />
              ) : (
                <div className="empty">
                  <PenLine size={32} />
                  {t('Abra um .tex na janela principal', 'Open a .tex in the main window')}
                  <Btn onClick={() => a.go(a.main)}>{a.main}</Btn>
                </div>
              )
            ) : id === 'library' ? (
              <Shelf a={a} />
            ) : (
              <BuildDesk a={a} />
            )}
          </>,
          frame.host,
          id,
        )
      })}
    </>
  )
}

function Shelf({ a }: any) {
  const { t, files, refs } = a
  const [q, filter] = useState(''),
    [file, show] = useState(''),
    [zoom, set] = useState(100)
  const media = files.filter((f) => /\.(pdf|jpg|jpeg|png|webp|svg|gif|bmp)$/i.test(f.name))
  const matches = (s) => s.toLowerCase().includes(q.toLowerCase())
  const current = media.some((f) => f.name === file) ? file : ''
  return (
    <div className="shelf col">
      <div className="bar">
        <input
          placeholder={t('Buscar imagem, PDF ou referência', 'Find an image, PDF or reference')}
          value={q}
          onChange={(e) => filter(e.target.value)}
        />
        {current && (
          <Btn icon={Library} onClick={() => show('')}>
            {t('Voltar', 'Back')}
          </Btn>
        )}
      </div>
      {current ? (
        /\.pdf$/i.test(current) ? (
          <Pdf embedded a={{ ...a, active: current }} src={a.src(current)} />
        ) : (
          <>
            <div className="bar">
              <span className="grow truncate">{file}</span>
              <input
                style={{ width: 105 }}
                aria-label="Zoom"
                type="range"
                min="25"
                max="300"
                value={zoom}
                onChange={(e) => set(+e.target.value)}
              />
              {zoom}%
              <Btn
                icon={Plus}
                onClick={() => {
                  a.figure(file)
                  window.focus()
                }}
              >
                {t('Inserir', 'Insert')}
              </Btn>
            </div>
            <div className="shelfImage">
              <img style={{ width: zoom + '%' }} src={a.src(current)} />
            </div>
          </>
        )
      ) : (
        <div className="deskScroll">
          <div className="mediaGrid">
            {media
              .filter((f) => matches(f.name))
              .map((f) => (
                <button
                  key={f.name}
                  onClick={() => {
                    show(f.name)
                    set(100)
                  }}
                >
                  {/\.pdf$/i.test(f.name) ? (
                    <FileText size={33} />
                  ) : (
                    <img loading="lazy" src={a.src(f.name)} />
                  )}
                  <span className="truncate">{leaf(f.name)}</span>
                </button>
              ))}
          </div>
          <h3>
            {t('Referências', 'References')} · {refs.length}
          </h3>
          {refs
            .filter((r) => matches([r.key, r.title, r.author, r.year].join(' ')))
            .map((r, i) => (
              <div key={i} className="deskRow row">
                <span className="grow">
                  {r.title || r.key}
                  <small>
                    {r.author} · {r.year}
                  </small>
                </span>
                <Btn className="border" onClick={() => a.insert('\\cite{' + r.key + '}')}>
                  {t('Citar', 'Cite')}
                </Btn>
              </div>
            ))}
        </div>
      )}
    </div>
  )
}
function BuildDesk({ a }: any) {
  const { t, main } = a
  const result = a.logs.find((l) => l.main === main)
  const [mode, tab] = useState('issues')
  return (
    <div className="deskScroll">
      <div className="seg">
        {[
          ['issues', t('Problemas', 'Issues')],
          ['log', 'Log'],
          ['outline', t('Estrutura', 'Outline')],
        ].map(([k, s]) => (
          <Btn key={k} active={mode === k} onClick={() => tab(k)}>
            {s}
          </Btn>
        ))}
      </div>
      <div className="deskRow row">
        <b className="grow">
          {result
            ? (result.ok ? '✓ ' : '× ') + result.engine + ' · ' + (result.duration / 1000).toFixed(1) + ' s'
            : main}
        </b>
        {result && (
          <Btn
            icon={Sparkles}
            onClick={() =>
              a.assist(
                t(
                  'Explique o log e proponha correções para os problemas.',
                  'Explain this log and propose fixes.',
                ),
                { mode: 'edit', scope: 'document', task: 'latex', log: result },
              )
            }
          >
            {t('Analisar', 'Analyze')}
          </Btn>
        )}
      </div>
      {mode === 'log' ? (
        <pre className="log">{result?.log}</pre>
      ) : mode === 'issues' && !a.issues.length ? (
        <p>{t('Nenhum problema detectado.', 'No issues found.')}</p>
      ) : (
        (mode === 'issues' ? a.issues : a.outline).map((x, i) => (
          <button
            className="deskRow"
            key={i}
            onClick={() => {
              a.go(x.name, x.line)
              window.focus()
            }}
          >
            {x.msg || x.value}
            <small>
              {x.name} · L{x.line}
            </small>
          </button>
        ))
      )}
    </div>
  )
}
