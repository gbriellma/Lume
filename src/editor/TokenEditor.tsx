import { useLayoutEffect, useRef, useState } from 'react'
import { argsOf } from './latexDocument'
import { Btn, Modal } from '../shared/controls'
import { TableTools } from './WriterTools'
import { Check, CodeXml } from 'lucide-react'
import { preview, readTable } from './preview'
export function EditToken({ item, a, close }: any) {
  const { t } = a
  const [raw, set] = useState(item.tex),
    [source, toggle] = useState(false)
  const previewRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const n = previewRef.current
    if (n) {
      n.replaceChildren()
      preview(n, raw, a, true)
    }
  }, [raw])
  const groups = argsOf(raw)
  const math = raw.match(
    /^(\\begin\{(?:equation\*?|align\*?|gather\*?)\}|\$\$?|\\\[|\\\()([\s\S]*?)(\\end\{[^}]+\}|\$\$?|\\\]|\\\))$/,
  )
  const table = readTable(raw)
  const graphic = raw.match(/\\includegraphics(\[[^\]]*\])?\s*\{([^}]+)\}/)
  const scale = graphic?.[1]?.match(/width\s*=\s*([\d.]+)\\(linewidth|textwidth|columnwidth)/)
  const float = raw.match(/\\begin\{(figure\*?)\}(\[[^\]]*\])?/)
  function resize(width: number) {
    const size = 'width=' + width / 100 + '\\' + (scale?.[2] || 'linewidth')
    const opts = (graphic[1] || '[]')
      .slice(1, -1)
      .split(',')
      .filter((x) => x.trim() && !/^\s*width\s*=/.test(x))
    set(
      raw.replace(
        graphic[0],
        () => '\\includegraphics[' + [...opts, size].join(',') + ']{' + graphic[2] + '}',
      ),
    )
  }
  const caption = raw.match(/\\caption\{([^{}]*)\}/)
  return (
    <Modal title={t('Editar elemento', 'Edit element')} close={close} wide>
      <div className="stack">
        <div ref={previewRef} className="writerAsset renderPreview" />
        {!source && math ? (
          <textarea
            autoFocus
            rows={4}
            value={math[2]}
            onChange={(e) => set(math[1] + e.target.value + math[3])}
          />
        ) : !source && (table || caption || graphic) ? (
          <>
            {graphic && (
              <>
                <label>
                  {t('Arquivo da figura', 'Image file')}
                  <select
                    value={graphic[2]}
                    onChange={(e) =>
                      set(
                        raw.replace(graphic[0], () =>
                          graphic[0].replace('{' + graphic[2] + '}', () => '{' + e.target.value + '}'),
                        ),
                      )
                    }
                  >
                    {[...new Set([graphic[2], ...a.imgs.map((f) => f.name)])].map((n: string) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {t('Largura', 'Width')} ·{' '}
                  {scale ? Math.round(+scale[1] * 100) + '%' : t('Original', 'Original')}
                  <input
                    type="range"
                    min="5"
                    max="100"
                    value={scale ? Math.round(+scale[1] * 100) : 100}
                    onChange={(e) => resize(+e.target.value)}
                  />
                </label>
                {float && (
                  <label>
                    {t('Posição', 'Placement')}
                    <select
                      value={float[2] || ''}
                      onChange={(e) =>
                        set(raw.replace(float[0], () => '\\begin{' + float[1] + '}' + e.target.value))
                      }
                    >
                      {[
                        ...new Set(['', '[htbp]', '[ht]', '[t]', '[b]', '[p]', '[!htbp]', float[2] || '']),
                      ].map((x) => (
                        <option key={x} value={x}>
                          {x || t('Automática', 'Automatic')}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </>
            )}

            {table && <TableTools t={t} raw={raw} set={set} table={table} />}
            {caption && (
              <label>
                {t('Legenda', 'Caption')}
                <input
                  value={caption[1]}
                  onChange={(e) => set(raw.replace(caption[0], () => '\\caption{' + e.target.value + '}'))}
                />
              </label>
            )}
          </>
        ) : !source && groups.length && !raw.startsWith('\\begin') ? (
          groups.map((g, i) => (
            <label key={i}>
              {t('Argumento', 'Argument')} {i + 1}
              <textarea
                rows={g.value.length > 100 ? 4 : 1}
                value={g.value}
                onChange={(e) => set(raw.slice(0, g.start) + e.target.value + raw.slice(g.end))}
              />
            </label>
          ))
        ) : (
          <textarea rows={7} value={raw} onChange={(e) => set(e.target.value)} />
        )}
        <div className="row">
          <Btn icon={CodeXml} active={source} onClick={() => toggle(!source)}>
            LaTeX
          </Btn>
          <span className="grow" />
          <Btn onClick={close}>{t('Cancelar', 'Cancel')}</Btn>
          <Btn
            className="primary"
            icon={Check}
            onClick={() => {
              item.save(raw)
              close()
            }}
          >
            {t('Aplicar', 'Apply')}
          </Btn>
        </div>
      </div>
    </Modal>
  )
}
