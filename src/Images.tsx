import React, { useEffect, useRef, useState } from 'react'
import exifr from 'exifr'
import UTIF from 'utif'
import { Btn, bytes, leaf, readData } from './shared'
import {
  Plus,
  Minus,
  RotateCw,
  ImagePlus,
  SlidersHorizontal,
  Maximize,
  Scan,
  Save,
  Trash2,
  Undo2,
  ArrowUpRight,
  Square,
  ChevronDown,
  Sparkles,
  Download,
} from 'lucide-react'
export function ImageView({ a }: any) {
  const { active, src, files, t, imgs, toast } = a
  const [img, set] = useState<HTMLImageElement>(),
    [info, meta] = useState<any>({}),
    [zoom, setZoom] = useState(0),
    [bg, background] = useState('grid'),
    [pixel, inspect] = useState(''),
    [rgb, channel] = useState('RGB'),
    [edit, tools] = useState(false),
    [error, fail] = useState(''),
    [other, compare] = useState(''),
    [overlay, mix] = useState(0),
    [format, type] = useState('png'),
    [quality, qualityTo] = useState(90),
    [marks, mark] = useState<any[]>([]),
    [draw, tool] = useState('')
  const init = { x: 0, y: 0, w: 0, h: 0, width: 0, angle: 0, light: 100, contrast: 100 }
  const [opt, options] = useState(init),
    canvas = useRef<HTMLCanvasElement>(null),
    hist = useRef<HTMLCanvasElement>(null),
    host = useRef<HTMLDivElement>(null),
    start = useRef<any>(null)
  const c = (k, v) => options((o) => ({ ...o, [k]: +v }))
  useEffect(() => {
    let gone = false,
      object = ''
    ;(async () => {
      const b = await (await fetch(src(active))).arrayBuffer()
      if (/\.tiff?$/i.test(active)) {
        const pages = UTIF.decode(b)
        UTIF.decodeImage(b, pages[0])
        const { width, height } = pages[0]
        const el = document.createElement('canvas')
        el.width = width
        el.height = height
        el.getContext('2d')!.putImageData(
          new ImageData(new Uint8ClampedArray(UTIF.toRGBA8(pages[0])), width, height),
          0,
          0,
        )
        object = el.toDataURL()
      }
      const i = new Image()
      i.src = object || src(active)
      await i.decode()
      if (gone) return
      set(i)
      options({ ...init, w: i.naturalWidth, h: i.naturalHeight, width: i.naturalWidth })
      try {
        meta(
          (await exifr.parse(b, [
            'Make',
            'Model',
            'LensModel',
            'ISO',
            'FNumber',
            'ExposureTime',
            'XResolution',
            'YResolution',
            'Software',
          ])) || {},
        )
      } catch {}
    })().catch(() => fail(t('Não foi possível decodificar a imagem.', 'Unable to decode image.')))
    return () => {
      gone = true
    }
  }, [active])
  useEffect(() => {
    if (!img || !canvas.current) return
    const { x, y, w, h, width, angle, light, contrast } = opt
    const height = Math.round((h * width) / w)
    if (!w || !h || !width || !height || height * width > 35000000) {
      fail('Limite • 35 MP')
      return
    }
    fail('')
    const el = canvas.current,
      ctx = el.getContext('2d', { willReadFrequently: true })!
    el.width = angle % 180 ? height : width
    el.height = angle % 180 ? width : height
    ctx.save()
    ctx.translate(el.width / 2, el.height / 2)
    ctx.rotate((angle * Math.PI) / 180)
    if (format === 'jpeg') {
      ctx.fillStyle = '#fff'
      ctx.fillRect(-width / 2, -height / 2, width, height)
    }
    ctx.filter = 'brightness(' + light + '%) contrast(' + contrast + '%)'
    ctx.drawImage(img, x, y, w, h, -width / 2, -height / 2, width, height)
    ctx.restore()
    const raw = ctx.getImageData(0, 0, el.width, el.height),
      bins = [new Uint32Array(256), new Uint32Array(256), new Uint32Array(256)]
    for (let i = 0; i < raw.data.length; i += 4) {
      for (let j = 0; j < 3; j++) {
        bins[j][raw.data[i + j]]++
        if (!rgb.includes('RGB'[j])) raw.data[i + j] = 0
      }
    }
    if (rgb !== 'RGB') ctx.putImageData(raw, 0, 0)
    const g = hist.current?.getContext('2d')
    if (g) {
      g.clearRect(0, 0, 256, 70)
      bins.forEach((bin, j) => {
        g.strokeStyle = ['#e35063', '#17a473', '#516af6'][j]
        const max = Math.log1p(Math.max(...bin))
        g.beginPath()
        bin.forEach((val, i) => g.lineTo(i, 69 - (66 * Math.log1p(val)) / max))
        g.stroke()
      })
    }
    for (const { x1, y1, x2, y2, mode } of marks) {
      ctx.lineWidth = Math.max(2, el.width / 250)
      ctx.strokeStyle = '#f54c33'
      ctx.lineJoin = 'round'
      if (mode === 'rect') ctx.strokeRect(x1, y1, x2 - x1, y2 - y1)
      else {
        const angle = Math.atan2(y2 - y1, x2 - x1),
          d = ctx.lineWidth * 5
        ctx.beginPath()
        ctx.moveTo(x1, y1)
        ctx.lineTo(x2, y2)
        for (const r of [-0.5, 0.5]) {
          ctx.moveTo(x2, y2)
          ctx.lineTo(x2 - d * Math.cos(angle + r), y2 - d * Math.sin(angle + r))
        }
        ctx.stroke()
      }
    }
  }, [img, opt, rgb, marks, format, edit])
  function coords(e) {
    const el = canvas.current!,
      r = el.getBoundingClientRect()
    return [
      Math.floor(((e.clientX - r.left) * el.width) / r.width),
      Math.floor(((e.clientY - r.top) * el.height) / r.height),
    ]
  }
  function hover(e) {
    const [x, y] = coords(e)
    const rgba = canvas.current!.getContext('2d')!.getImageData(x, y, 1, 1).data
    inspect(x + ', ' + y + ' • RGBA ' + Array.from(rgba).join(' '))
  }
  async function save() {
    const name = prompt(t('Salvar cópia como', 'Save copy as'), active.replace(/\.[^.]+$/, '-edit.' + format))
    if (!name || !name.toLowerCase().endsWith('.' + format)) return
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.current!.toBlob(
        (b) => (b ? resolve(b) : reject(Error('Canvas'))),
        'image/' + format,
        quality / 100,
      ),
    )
    await a.file('new', name, { base64: await readData(blob) })
  }
  function trim() {
    if (!img || opt.angle || opt.width !== opt.w)
      return toast(t('Use a escala original sem rotação', 'Use original scale and rotation'))
    const el = canvas.current!,
      data = el.getContext('2d')!.getImageData(0, 0, el.width, el.height).data
    let l = el.width,
      r = 0,
      top = el.height,
      b = 0
    for (let i = 0; i < data.length; i += 4)
      if (data[i + 3] > 5 && Math.min(data[i], data[i + 1], data[i + 2]) < 246) {
        const x = (i / 4) % el.width,
          y = Math.floor(i / 4 / el.width)
        l = Math.min(l, x)
        r = Math.max(r, x)
        top = Math.min(top, y)
        b = Math.max(b, y)
      }
    if (r > l && b > top)
      options({ ...opt, x: opt.x + l, y: opt.y + top, w: r - l + 1, h: b - top + 1, width: r - l + 1 })
  }
  function field(k, label, max, min = 0, range = false) {
    return (
      <label>
        {label} {range && opt[k]}
        <input
          type={range ? 'range' : 'number'}
          min={min}
          max={max}
          value={opt[k]}
          onChange={(e) => c(k, Math.min(max, Math.max(min, +e.target.value)))}
        />
      </label>
    )
  }
  return (
    <section className="imageView col" ref={host}>
      <div className="bar">
        <Btn icon={Minus} label="−" onClick={() => setZoom(Math.max(1, (zoom || 100) - 10))} />
        <button onClick={() => setZoom(zoom ? 0 : 100)}>{zoom ? zoom + '%' : t('Ajustar', 'Fit')}</button>
        <Btn label="+" icon={Plus} onClick={() => setZoom(Math.min(1600, (zoom || 100) + 10))} />
        <Btn icon={RotateCw} label="90°" onClick={() => c('angle', (opt.angle + 90) % 360)} />
        <Btn
          icon={Maximize}
          label="Fullscreen"
          onClick={() =>
            document.fullscreenElement ? document.exitFullscreen() : host.current!.requestFullscreen()
          }
        />
        <Btn icon={SlidersHorizontal} active={edit} onClick={() => tools(!edit)}>
          {t('Editar', 'Edit')}
        </Btn>
        <Btn icon={ImagePlus} onClick={() => a.figure(active)}>
          {t('Inserir', 'Insert')}
        </Btn>
      </div>
      <div className="picArea">
        <div className={'picScroll ' + bg}>
          <div
            className={'picInner ' + (overlay ? 'overlay' : '')}
            style={{
              width: zoom
                ? (((canvas.current?.width || 1) * zoom) / 100) * (other && !overlay ? 2 : 1)
                : '100%',
            }}
          >
            <canvas
              ref={canvas}
              style={{
                imageRendering: zoom > 100 ? 'pixelated' : 'auto',
                cursor: draw ? 'crosshair' : 'default',
              }}
              onPointerMove={hover}
              onPointerDown={(e) => {
                if (draw) {
                  start.current = coords(e)
                  e.currentTarget.setPointerCapture(e.pointerId)
                }
              }}
              onPointerUp={(e) => {
                if (start.current) {
                  const [x1, y1] = start.current,
                    [x2, y2] = coords(e)
                  mark([...marks, { x1, y1, x2, y2, mode: draw }])
                  start.current = null
                }
              }}
            />
            {other && <img src={src(other)} style={{ opacity: overlay ? overlay / 100 : 1 }} />}
          </div>
        </div>
        {edit && img && (
          <div className="imageTools stack">
            <b>{t('Recorte', 'Crop')}</b>
            <div className="grid2">
              {field('x', 'X', img.width - 1)}
              {field('y', 'Y', img.height - 1)}
              {field('w', t('Largura', 'Width'), img.width - opt.x, 1)}
              {field('h', t('Altura', 'Height'), img.height - opt.y, 1)}
            </div>
            <Btn className="border" onClick={trim}>
              {t('Aparar branco', 'Trim white')}
            </Btn>
            {field('width', t('Saída • px', 'Output • px'), 12000, 1)}
            {field('light', t('Brilho', 'Brightness'), 200, 0, true)}
            {field('contrast', t('Contraste', 'Contrast'), 200, 0, true)}
            <div className="row">
              <Btn
                icon={ArrowUpRight}
                active={draw === 'arrow'}
                onClick={() => tool(draw === 'arrow' ? '' : 'arrow')}
              />
              <Btn
                icon={Square}
                active={draw === 'rect'}
                onClick={() => tool(draw === 'rect' ? '' : 'rect')}
              />
              <Btn icon={Undo2} onClick={() => mark(marks.slice(0, -1))} />
            </div>
            <select value={rgb} onChange={(e) => channel(e.target.value)}>
              {['RGB', 'R', 'G', 'B'].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <canvas ref={hist} width={256} height={70} />
            <select value={bg} onChange={(e) => background(e.target.value)}>
              <option value="grid">{t('Transparente', 'Transparent')}</option>
              <option value="white">{t('Branco', 'White')}</option>
              <option value="black">{t('Escuro', 'Dark')}</option>
            </select>
            <select value={other} onChange={(e) => compare(e.target.value)}>
              <option value="">{t('Comparar com…', 'Compare…')}</option>
              {imgs
                .filter((f) => f.name !== active)
                .map((f) => (
                  <option key={f.name}>{f.name}</option>
                ))}
            </select>
            {other && (
              <label>
                {t('Sobreposição', 'Overlay')} {overlay}%
                <input type="range" value={overlay} onChange={(e) => mix(+e.target.value)} />
              </label>
            )}
            <select value={format} onChange={(e) => type(e.target.value)}>
              {['png', 'jpeg', 'webp'].map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
            {format !== 'png' && (
              <label>
                {t('Qualidade', 'Quality')} {quality}
                <input type="range" value={quality} onChange={(e) => qualityTo(+e.target.value)} />
              </label>
            )}
            <Btn icon={Save} className="primary" onClick={save} disabled={!!error}>
              {t('Salvar cópia', 'Save copy')}
            </Btn>
            <small>{t('Sem metadados', 'No metadata')}</small>
            {Object.entries(info).map(([k, v]) => (
              <small key={k}>
                {k} • {String(v)}
              </small>
            ))}
          </div>
        )}
      </div>
      <div className="picStatus">
        {error ||
          (img &&
            [
              img.naturalWidth + ' × ' + img.naturalHeight,
              bytes(files.find((f) => f.name === active)?.size || 0),
              info.XResolution ? info.XResolution + ' DPI' : '',
              pixel,
            ]
              .filter(Boolean)
              .join(' • '))}
      </div>
    </section>
  )
}
