import { useEffect, useRef, useState } from 'react'
import { getDocument } from 'pdfjs-dist'
import { Btn } from '../shared/controls'
import { ChevronLeft, ChevronRight, Plus, Minus } from 'lucide-react'
import './compare.css'

// Raster comparisons use identical physical scales, even if the two paper sizes differ.
export function Compare({ before, after, t, initial = 1 }: any) {
  const [docs, set] = useState<any[]>([]),
    [page, go] = useState(initial),
    [zoom, scale] = useState(100)
  const [error, fail] = useState(''),
    [summary, report] = useState('')
  const [layer, show] = useState('diff')
  const output = useRef<HTMLCanvasElement>(null)
  const total = Math.max(1, ...docs.map((d) => d.numPages))
  useEffect(() => {
    let dead = false
    const tasks = [before, after].map((url) => getDocument({ url, useSystemFonts: true }))
    set([])
    fail('')
    Promise.all(tasks.map((x) => x.promise))
      .then((pair) => {
        if (!dead) {
          set(pair)
          go(Math.min(initial, Math.max(...pair.map((d) => d.numPages))))
        }
      })
      .catch((e) => {
        if (!dead) fail(e.message)
      })
    return () => {
      dead = true
      tasks.forEach((task) => task.destroy())
    }
  }, [before, after])
  useEffect(() => {
    const canvas = output.current!
    canvas.hidden = true
    if (!docs.length) return
    let dead = false
    const renders: any[] = []
    report('')
    fail('')
    ;(async () => {
      const sheets = await Promise.all(docs.map((d) => (page <= d.numPages ? d.getPage(page) : null)))
      if (dead) return
      const views = sheets.map((s) => s?.getViewport({ scale: 1 }))
      const ratio = Math.min(
        2.5,
        1700 / Math.max(...views.map((v) => v?.width || 0)),
        2400 / Math.max(...views.map((v) => v?.height || 0)),
      )
      const dimensions = sheets.map((s) => s?.getViewport({ scale: ratio }))
      const width = Math.ceil(Math.max(...dimensions.map((v) => v?.width || 0))),
        height = Math.ceil(Math.max(...dimensions.map((v) => v?.height || 0)))
      const pair = await Promise.all(
        sheets.map(async (s, i) => {
          const el = document.createElement('canvas')
          el.width = width
          el.height = height
          const ctx = el.getContext('2d', { willReadFrequently: true })!
          ctx.fillStyle = '#fff'
          ctx.fillRect(0, 0, width, height)
          if (s) {
            const render = s.render({ canvas: el, viewport: dimensions[i] })
            renders.push(render)
            await render.promise
          }
          return ctx.getImageData(0, 0, width, height)
        }),
      )
      if (dead) return
      const [prior, next] = pair.map((x) => x.data)
      let changed = 0
      if (layer === 'diff')
        for (let i = 0; i < next.length; i += 4) {
          const r = prior[i] - next[i],
            g = prior[i + 1] - next[i + 1],
            b = prior[i + 2] - next[i + 2]
          if (Math.max(Math.abs(r), Math.abs(g), Math.abs(b)) > 22) {
            changed++
            const added = r + g + b > 0
            next[i] = added ? 0 : 210
            next[i + 1] = added ? 135 : 34
            next[i + 2] = added ? 114 : 89
          } else {
            const grey = (next[i] + next[i + 1] + next[i + 2]) / 4 + 63
            next[i] = next[i + 1] = next[i + 2] = grey
          }
        }
      canvas.width = width
      canvas.height = height
      canvas.getContext('2d')!.putImageData(pair[layer === 'before' ? 0 : 1], 0, 0)
      canvas.hidden = false
      report(
        !sheets[0]
          ? t('Página nova', 'New page')
          : !sheets[1]
            ? t('Página removida', 'Removed page')
            : layer !== 'diff'
              ? ' '
              : changed
                ? t('Diferenças visuais', 'Visual changes')
                : t('Sem diferenças visíveis', 'No visible changes'),
      )
    })().catch((e) => {
      if (!dead) fail(e.message)
    })
    return () => {
      dead = true
      renders.forEach((r) => r.cancel())
    }
  }, [docs, layer, page])
  return (
    <div className="pdfCompare">
      <div className="row">
        <Btn
          icon={ChevronLeft}
          label={t('Anterior', 'Previous')}
          disabled={page <= 1}
          onClick={() => go(page - 1)}
        />
        {page} / {total}
        <Btn
          icon={ChevronRight}
          label={t('Próxima', 'Next')}
          disabled={page >= total}
          onClick={() => go(page + 1)}
        />
        <select aria-label={t('Camada', 'Layer')} value={layer} onChange={(e) => show(e.target.value)}>
          <option value="diff">{t('Diferenças', 'Differences')}</option>
          <option value="before">{t('Antes', 'Before')}</option>
          <option value="after">{t('Depois', 'After')}</option>
        </select>
        <Btn icon={Minus} disabled={zoom <= 50} onClick={() => scale(zoom - 25)} />
        {zoom}%<Btn icon={Plus} disabled={zoom >= 300} onClick={() => scale(zoom + 25)} />
        <span className="grow" />
        {layer === 'diff' && (
          <>
            <b className="removedInk">− {t('Antes', 'Before')}</b>
            <b className="addedInk">+ {t('Depois', 'After')}</b>
          </>
        )}
      </div>
      <div className="raster" key={page}>
        <canvas style={{ width: zoom + '%' }} ref={output} />
      </div>
      <small role="status">
        {error || summary || t('Comparando…', 'Comparing…')} ·{' '}
        {t(
          'Comparação por pixel. Quebras de linha também aparecem em destaque.',
          'Pixel comparison also highlights reflow.',
        )}
      </small>
    </div>
  )
}
