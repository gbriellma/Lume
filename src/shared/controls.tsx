import { X, FileText, FileCode2, BookOpen, Image as Photo, FileSpreadsheet } from 'lucide-react'
import { isImg, isPdf } from './files'
export function Btn({
  icon: Icon,
  label,
  children,
  onClick,
  active,
  className = '',
  size = 17,
  ...props
}: any) {
  return (
    <button
      {...props}
      title={label}
      aria-label={label}
      className={'btn ' + (children ? 'withText ' : '') + (active ? 'active ' : '') + className}
      onClick={onClick}
    >
      {Icon && <Icon size={size} />} {children}
    </button>
  )
}
export function FileIcon({ name, img, size = 16 }: any) {
  if (isImg(name) && img && !/\.tiff?$/i.test(name)) return <img className="thumb" src={img} />
  const [I, color] = /\.bib$/i.test(name)
    ? [BookOpen, '#d68b21']
    : isImg(name)
      ? [Photo, '#14a187']
      : isPdf(name)
        ? [FileText, '#dc6267']
        : /\.tex$/i.test(name)
          ? [FileText, '#6a59ce']
          : /\.csv$/i.test(name)
            ? [FileSpreadsheet, '#119884']
            : [FileCode2, '#6684ae']
  return <I color={color} size={size} />
}
export function Modal({ title, close, children, wide = false }: any) {
  return (
    <div
      className="shade"
      onMouseDown={(e) => {
        if (e.currentTarget === e.target) close()
      }}
    >
      <section role="dialog" aria-label={title} className={'modal ' + (wide ? 'wide' : '')}>
        <header>
          <strong>{title}</strong>
          <Btn label="Fechar / Close" icon={X} onClick={close} />
        </header>
        <div className="inside">{children}</div>
      </section>
    </div>
  )
}
export function Split({ vertical, onChange, className = '' }: any) {
  return (
    <div
      className={'split ' + (vertical ? 'horizontal ' : '') + className}
      onPointerDown={(e) => {
        const el = e.currentTarget
        el.setPointerCapture(e.pointerId)
        const start = vertical ? e.clientY : e.clientX
        el.onpointermove = (ev) => onChange((vertical ? ev.clientY : ev.clientX) - start)
        el.onlostpointercapture = () => {
          el.onpointermove = null
        }
      }}
    />
  )
}
