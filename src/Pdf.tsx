import React, { useState, useRef, useEffect, useLayoutEffect } from 'react'
import * as pdf from 'pdfjs-dist'
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { Btn, usePref, Modal } from './shared'
import { Compare } from './Compare'
import { createPortal } from 'react-dom'
import { FileDiff } from 'lucide-react'
import {
  PanelLeft,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  Maximize,
  Minimize,
  Download,
  Ellipsis,
  ArrowUpRight,
  Search,
  RotateCw,
  BookOpen,
  Printer,
  FileText,
  Bookmark,
  BookmarkCheck,
  MessageSquare,
  Columns2,
  X,
  Scan,
  PanelTop,
  ChevronDown,
  ExternalLink,
  ZoomIn,
  LoaderCircle,
} from 'lucide-react'
pdf.GlobalWorkerOptions.workerSrc = worker
function Sheet({ doc, num, width, rotation, thumb = false, query, onHit, point, notes, click, base }: any) {
  const host = useRef<HTMLDivElement>(null),
    [ratio, setRatio] = useState(base),
    [visible, show] = useState(num === 1)
  useEffect(() => {
    const ob = new IntersectionObserver((e) => show(e[0].isIntersecting), {
      root: host.current!.closest('.pdfBody'),
      rootMargin: '600px',
    })
    ob.observe(host.current!)
    return () => ob.disconnect()
  }, [])
  useEffect(() => {
    if (!visible || !width) return
    let dead = false,
      task: any,
      layer: any
    const el = host.current!
    ;(async () => {
      const page = await doc.getPage(num)
      if (dead) return
      const rot = (page.rotate + rotation) % 360
      const scale = width / page.getViewport({ scale: 1, rotation: rot }).width
      const view = page.getViewport({ scale, rotation: rot })
      setRatio(view.height / view.width)
      const canvas = document.createElement('canvas'),
        factor = Math.min(2.4, 4200 / width)
      canvas.width = view.width * factor
      canvas.height = view.height * factor
      task = page.render({ canvas, viewport: view, transform: [factor, 0, 0, factor, 0, 0] })
      await task.promise
      if (dead) return
      const box = el.querySelector('.paperContents')!
      box.replaceChildren(canvas)
      if (thumb) return
      const text = document.createElement('div')
      text.className = 'textLayer'
      text.style.setProperty('--total-scale-factor', String(scale))
      box.append(text)
      layer = new pdf.TextLayer({
        viewport: view,
        textContentSource: page.streamTextContent(),
        container: text,
      })
      await layer.render()
      if (!dead) highlight()
    })().catch((e) => {
      if (!dead) console.warn(e)
    })
    return () => {
      dead = true
      task?.cancel()
      layer?.cancel()
      if (!visible) el.querySelector('.paperContents')?.replaceChildren()
    }
  }, [doc, num, width, rotation, visible])
  const searchRef = useRef(query)
  searchRef.current = query
  function highlight() {
    host.current
      ?.querySelectorAll('.textLayer span')
      .forEach((s) =>
        s.classList.toggle(
          'match',
          !!searchRef.current && s.textContent!.toLowerCase().includes(searchRef.current.toLowerCase()),
        ),
      )
  }
  useEffect(highlight, [query])
  return (
    <div
      ref={host}
      data-num={num}
      className="sheet"
      style={{ width, height: width * ratio }}
      onClick={click}
      onDoubleClick={(e) => {
        if (thumb || rotation || !onHit) return
        const r = e.currentTarget.getBoundingClientRect()
        doc.getPage(num).then((page) => {
          const w = page.getViewport({ scale: 1 }).width
          onHit({ page: num, x: ((e.clientX - r.left) * w) / width, y: ((e.clientY - r.top) * w) / width })
        })
      }}
    >
      <div className="paperContents" />
      {point?.page === num && !rotation && <div className="pin" style={{ top: (point.y * width) / 595 }} />}
      {notes
        ?.filter((n) => n.page === num)
        .map((n, i) => (
          <span className="note" title={n.text} key={i} style={{ top: n.y + '%', left: n.x + '%' }}>
            <MessageSquare size={16} />
          </span>
        ))}
    </div>
  )
}
export function Pdf({ a, src, embedded = false }: any) {
  const { t, p, main } = a
  const [doc, setDoc] = useState<any>(),
    [error, fail] = useState(''),
    [page, setPage] = useState(1),
    [zoom, setZoom] = useState(100),
    [w, width] = useState(480),
    [rotation, rotate] = useState(0),
    [thumbs, toggle] = useState(false),
    [menu, more] = useState(false),
    [query, search] = useState(''),
    [find, showFind] = useState(false),
    [double, pair] = useState(false),
    [sticky, annotate] = useState(false),
    [previous, compare] = useState(false),
    [marks, bookmark] = usePref<number[]>('marks' + src.split('&v=')[0], []),
    [notes, note] = usePref<any[]>('notes' + src.split('&v=')[0], []),
    [base, setBase] = useState(1.414)
  const [diff, showDiff] = useState(false)
  useEffect(() => {
    compare(false)
    showDiff(false)
  }, [src])
  const scroll = useRef<HTMLDivElement>(null),
    host = useRef<HTMLDivElement>(null),
    current = useRef<any>(null),
    timer = useRef<any>(0)
  useEffect(() => {
    let dead = false
    fail('')
    const task = pdf.getDocument({ url: src + (previous ? '&prev=1' : ''), useSystemFonts: true })
    task.promise
      .then(async (d) => {
        const first = await d.getPage(1)
        if (dead) return
        const vp = first.getViewport({ scale: 1 })
        setBase(vp.height / vp.width)
        const last = current.current
        current.current = task
        setDoc(d)
        if (!embedded) a.pageCount(d.numPages)
        if (last) setTimeout(() => last.destroy(), 300)
      })
      .catch((e) => {
        if (!dead) fail(e.message)
      })
    return () => {
      dead = true
      if (current.current !== task) task.destroy()
    }
  }, [src, previous])
  useEffect(
    () => () => {
      current.current?.destroy()
      clearTimeout(timer.current)
    },
    [],
  )
  useLayoutEffect(() => {
    const ob = new ResizeObserver(([r]) => {
      clearTimeout(timer.current)
      timer.current = setTimeout(() => width(r.contentRect.width), 55)
    })
    ob.observe(scroll.current!)
    return () => ob.disconnect()
  }, [])
  const goto = (n: number, offset = 0) => {
    const el = scroll.current?.querySelector<HTMLElement>('[data-num="' + n + '"]')
    if (!el || !scroll.current) return
    scroll.current.scrollTop = el.offsetTop - 16 + offset
    setPage(n)
  }
  useEffect(() => {
    const r = a.requestedPage
    if (doc && r && r.name === (embedded ? a.active : '@pdf/' + main)) goto(r.page)
  }, [doc, a.requestedPage])
  const size = Math.round((Math.max(120, (w - (double ? 50 : 36)) / (double ? 2 : 1)) * zoom) / 100)
  useEffect(() => {
    if (a.point && doc && !embedded) goto(a.point.page, Math.max(0, (a.point.y * size) / 595 - 180))
  }, [a.point])
  useEffect(() => {
    if (doc && page > 1) goto(Math.min(page, doc.numPages))
  }, [zoom, double, rotation, w])
  const pages = Array.from({ length: doc?.numPages || 0 }, (_, i) => i + 1)
  async function next() {
    if (!query || !doc) return
    for (let i = 0; i < pages.length; i++) {
      const n = ((page + i) % pages.length) + 1
      const txt = await (await doc.getPage(n)).getTextContent()
      if (
        txt.items
          .map((s) => s.str)
          .join(' ')
          .toLowerCase()
          .includes(query.toLowerCase())
      )
        return goto(n)
    }
    a.toast(t('Nenhum resultado', 'No matches'))
  }
  const action = (Icon, label, fn) => (
    <Btn
      icon={Icon}
      onClick={() => {
        more(false)
        fn()
      }}
    >
      {label}
    </Btn>
  )
  return (
    <section
      className="pdf col"
      ref={host}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          more(false)
          annotate(false)
          showFind(false)
        }
      }}
    >
      {diff &&
        createPortal(
          <Modal
            wide
            title={t('Comparar compilações', 'Compare builds') + ' · ' + main}
            close={() => showDiff(false)}
          >
            <Compare t={t} initial={page} before={src + '&prev=1'} after={src} />
          </Modal>,
          host.current?.ownerDocument.body || document.body,
        )}
      <div className="bar pdfBar">
        <Btn
          label={t('Miniaturas', 'Thumbnails')}
          icon={PanelLeft}
          active={thumbs}
          onClick={() => toggle(!thumbs)}
        />
        <Btn
          className="extra"
          icon={Search}
          label={t('Pesquisar no PDF', 'Search PDF')}
          onClick={() => showFind(!find)}
        />
        <i />
        <div className="row pager">
          <Btn
            label={t('Anterior', 'Previous')}
            icon={ChevronLeft}
            disabled={page <= 1}
            onClick={() => goto(page - 1)}
          />
          <input
            aria-label="Página"
            key={page}
            defaultValue={page}
            onFocus={(e) => e.target.select()}
            onKeyDown={(e) => {
              if (e.key === 'Enter') goto(+e.currentTarget.value)
            }}
          />
          <span>/</span>
          {pages.length || '–'}
          <Btn
            label={t('Próxima', 'Next')}
            icon={ChevronRight}
            disabled={page >= pages.length}
            onClick={() => goto(page + 1)}
          />
        </div>
        <i />
        <div className="row zoom">
          <Btn icon={Minus} label="Zoom −" onClick={() => setZoom(Math.max(25, zoom - 10))} />
          <button title={t('Ajustar à largura', 'Fit width')} onClick={() => setZoom(100)}>
            {zoom}%
          </button>
          <Btn icon={Plus} label="Zoom +" onClick={() => setZoom(Math.min(400, zoom + 10))} />
        </div>
        <span className="grow" />
        <Btn
          icon={Download}
          label={t('Baixar PDF', 'Download PDF')}
          onClick={() => {
            let el = document.createElement('a')
            el.href = src + (previous ? '&prev=1' : '')
            el.download = (embedded ? a.active : main).replace(/\.tex$/i, '.pdf')
            el.click()
          }}
        />
        <Btn
          className="fullPdf"
          icon={Maximize}
          label={t('Tela cheia', 'Full screen')}
          onClick={() =>
            host.current?.ownerDocument.fullscreenElement
              ? host.current.ownerDocument.exitFullscreen()
              : host.current?.requestFullscreen()
          }
        />
        {!embedded && !a.windows.frames.pdf && (
          <Btn
            className="desktop"
            label={t('Separar PDF', 'Detach PDF')}
            icon={ExternalLink}
            onClick={() => a.windows.open('pdf')}
          />
        )}
        <Btn icon={Ellipsis} label={t('Opções do PDF', 'PDF options')} onClick={() => more(!menu)} />
      </div>
      {menu && (
        <>
          <div className="dismiss" onClick={() => more(false)} />
          <div className="pop pdfMenu">
            {action(Search, t('Buscar', 'Search'), () => showFind(!find))}
            {action(ExternalLink, t('Abrir em outra janela', 'Open new window'), () =>
              window.open(src + (previous ? '&prev=1' : ''), '_blank', 'noopener,popup'),
            )}
            {action(Printer, t('Imprimir', 'Print'), () => {
              const win = window.open(src + (previous ? '&prev=1' : ''), '_blank')
              if (win) win.onload = () => win.print()
            })}
            {action(RotateCw, t('Girar 90°', 'Rotate 90°'), () => rotate((rotation + 90) % 360))}
            {action(
              Columns2,
              double ? t('Página única', 'Single page') : t('Página dupla', 'Two pages'),
              () => pair(!double),
            )}
            {action(
              Bookmark,
              marks.includes(page)
                ? t('Remover marcador', 'Remove bookmark')
                : t('Marcar página', 'Bookmark page'),
              () => bookmark(marks.includes(page) ? marks.filter((n) => n !== page) : [...marks, page]),
            )}
            {action(MessageSquare, t('Anotar na página', 'Add note'), () => annotate(!sticky))}
            {!embedded &&
              a.prev &&
              action(
                BookOpen,
                previous ? t('PDF atual', 'Current PDF') : t('Ver PDF anterior', 'View previous PDF'),
                () => compare(!previous),
              )}
            {!embedded &&
              a.prev &&
              action(FileDiff, t('Destacar diferenças', 'Highlight changes'), () => showDiff(true))}
            {marks.map((n) => (
              <Btn
                key={n}
                icon={BookmarkCheck}
                onClick={() => {
                  goto(n)
                  more(false)
                }}
              >
                {t('Página', 'Page')} {n}
              </Btn>
            ))}
            {notes.map((n, i) => (
              <div className="row" key={i}>
                <button
                  className="grow truncate"
                  onClick={() => {
                    goto(n.page)
                    more(false)
                  }}
                >
                  {n.page} • {n.text}
                </button>
                <Btn icon={X} onClick={() => note(notes.filter((x) => x !== n))} />
              </div>
            ))}
          </div>
        </>
      )}
      {find && (
        <div className="row tools">
          <input
            placeholder={t('Buscar no PDF', 'Search PDF')}
            autoFocus
            value={query}
            onChange={(e) => search(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') next()
            }}
          />
          <Btn onClick={next} icon={ChevronRight} />
          <Btn
            icon={X}
            onClick={() => {
              showFind(false)
              search('')
            }}
          />
        </div>
      )}
      {(sticky || previous) && (
        <button
          className="notice"
          onClick={() => {
            annotate(false)
            compare(false)
          }}
        >
          {sticky
            ? t('Clique na página para anotar', 'Click to add note')
            : t('PDF anterior', 'Previous PDF')}{' '}
          ×
        </button>
      )}
      <div className="pdfBody">
        {thumbs && (
          <aside className="thumbList">
            {pages.map((n) => (
              <button key={n} onClick={() => goto(n)} className={n === page ? 'chosen' : ''}>
                <Sheet doc={doc} num={n} thumb width={85} rotation={rotation} base={base} />
                {n}
              </button>
            ))}
          </aside>
        )}
        <div
          className="paperScroll"
          ref={scroll}
          onScroll={(e) => {
            const el = e.currentTarget,
              top = el.scrollTop
            const candidates = Array.from(el.querySelectorAll<HTMLElement>('[data-num]'))
            const n = candidates.find((c) => c.offsetTop + c.clientHeight > top + 80)
            if (n) setPage(+n.dataset.num!)
          }}
        >
          {error ? (
            <p>{error}</p>
          ) : !doc ? (
            <div className="empty">
              <LoaderCircle className="spin" />
            </div>
          ) : (
            <div
              className={'pages ' + (double ? 'double' : '')}
              style={{ width: double ? size * 2 + 14 : size }}
            >
              {pages.map((num) => (
                <Sheet
                  key={num}
                  {...{ doc, num, width: size, rotation, base, query, notes }}
                  point={!embedded && a.point}
                  onHit={!embedded && a.inverse}
                  click={(e) => {
                    if (!sticky) return
                    const r = e.currentTarget.getBoundingClientRect()
                    const text = prompt(t('Anotação', 'Note'))
                    if (text)
                      note([
                        ...notes,
                        {
                          page: num,
                          x: ((e.clientX - r.left) / r.width) * 100,
                          y: ((e.clientY - r.top) / r.height) * 100,
                          text,
                        },
                      ])
                    annotate(false)
                  }}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
