import { createPortal } from 'react-dom'
import { useState, useRef, useEffect } from 'react'
import { WandSparkles, Check, RefreshCw, Square, Play, PenLine } from 'lucide-react'
import { Btn, Modal } from '../shared/controls'
import { leaf } from '../shared/files'
import { Diff } from '../shared/Diff'
import { Answer } from './Answer'
import { actions } from './context'
import './inline.css'

export function InlineAI({ a }: any) {
  const [excerpt, pick] = useState<any>()
  const { t, active, pos } = a
  const hasText = Object.hasOwn(a.texts, active)
  if (!hasText) return null
  function open() {
    const raw = a.texts[active],
      s = raw.replaceAll('\r\n', '\n')
    const point = Math.min(s.length, pos.from)
    const start = pos.text ? point : s.lastIndexOf('\n', Math.max(-1, point - 1)) + 1
    const end = pos.text ? point + pos.text.length : s.indexOf('\n', point)
    const text = s.slice(start, end < 0 ? s.length : end)
    if (!text.trim() || (pos.text && text !== pos.text))
      return a.toast(t('Selecione um trecho de texto no documento.', 'Select some document text.'))
    pick({ file: active, start, text, raw, point: point - start, selected: !!pos.text })
  }
  return (
    <>
      <Btn
        className="quickWand"
        label={t('Reescrever no editor', 'Rewrite in editor')}
        icon={WandSparkles}
        onClick={open}
      />
      {excerpt &&
        createPortal(
          <Compose a={a} excerpt={excerpt} close={() => pick(null)} />,
          a.secondary ? a.windows.frames.visual.host.ownerDocument.body : document.body,
        )}
    </>
  )
}

function Compose({ a, excerpt, close }: any) {
  const { t } = a
  const { text, raw, file, start, point, selected } = excerpt
  const [prompt, set] = useState(''),
    [busy, work] = useState(false),
    [err, fail] = useState(''),
    [result, preview] = useState<any>(),
    [saving, save] = useState(false)
  const control = useRef<AbortController>(null)
  const service = a.pen.current
  useEffect(() => () => control.current?.abort(), [])
  const stale = a.texts[file] !== raw || a.active !== file
  if (!service) return null
  const options = actions(t).slice(0, 6)
  async function generate() {
    if (stale || !prompt.trim() || busy) return
    work(true)
    fail('')
    preview(null)
    const controller = (control.current = new AbortController())
    try {
      const r = await service.generate({ text, file, point, prompt }, controller.signal)
      if (controller.signal.aborted) return
      let value = text
      for (const change of [...r.edits].sort((a, b) => b.start - a.start)) {
        if (change.name !== file || !change.before || value.slice(change.start, change.end) !== change.before)
          throw Error(t('Trecho inválido', 'Invalid span'))
        value = value.slice(0, change.start) + change.after + value.slice(change.end)
      }
      preview({ ...r, value })
    } catch (e: any) {
      if (!controller.signal.aborted) fail(e.message)
    } finally {
      work(false)
    }
  }
  async function accept(build) {
    if (stale || saving || !result?.edits.length) return
    if (
      result.edits.some((e) => e.numbers?.length) &&
      !confirm(
        t(
          'Você conferiu os valores novos com as fontes?',
          'Have you verified new values against your sources?',
        ),
      )
    )
      return
    save(true)
    fail('')
    const s = raw.replaceAll('\r\n', '\n'),
      next = s.slice(0, start) + result.value + s.slice(start + text.length)
    try {
      await a.apply({ [file]: next }, 'IA · ' + prompt.slice(0, 60), { [file]: raw })
      service.accept(file, raw, result.id)
      close()
      if (build) await a.build()
    } catch (e: any) {
      fail(e.message)
    } finally {
      save(false)
    }
  }
  return (
    <Modal
      wide
      title={t('Reescrever no editor', 'Rewrite in editor')}
      close={() => {
        if (!saving) close()
      }}
    >
      <div className="stack inlineWriting">
        <div className="row">
          <PenLine size={15} />
          <b className="grow truncate">{leaf(file)}</b>
          <small>
            {selected ? t('Seleção', 'Selection') : t('Linha atual', 'Current line')} · {text.length}{' '}
            {t('caracteres', 'characters')}
          </small>
        </div>
        <div className="excerpt">
          {result?.edits.length ? <Diff before={text} after={result.value} /> : text}
        </div>
        {!busy && !result && (
          <div className="row wrap">
            {options.map(([, label, instruction], i) => (
              <Btn key={i} className="border" onClick={() => set(instruction)}>
                {label}
              </Btn>
            ))}
          </div>
        )}
        <textarea
          autoFocus
          disabled={busy || saving}
          aria-label={t('Instrução', 'Instruction')}
          rows={3}
          value={prompt}
          onChange={(e) => set(e.target.value)}
          placeholder={t('Como quer melhorar este trecho?', 'How should this passage change?')}
        />
        <details>
          <summary>
            {service.provider} · {service.model || t('Padrão', 'Default')} ·{' '}
            {t('Dados do envio', 'Outgoing data')}
          </summary>
          <p>
            {t(
              'Serão enviados apenas o trecho exibido, o nome do arquivo, a posição do cursor, o pedido e as instruções abaixo.',
              'Only the excerpt, filename, cursor, prompt and instructions below are shared.',
            )}
          </p>
          <pre>{service.instructions || t('Sem instruções adicionais', 'No extra instructions')}</pre>
        </details>
        {result && (
          <div className="inlineReply">
            <Answer a={a} value={result.answer} id={result.id} />
            {!result.edits.length && (
              <small>{t('Nenhuma alteração aplicável.', 'No applicable edits.')}</small>
            )}
            {result.edits.flatMap((x) => x.numbers || []).length > 0 && (
              <p className="danger">
                {t('Verifique os números novos', 'Review new numbers')} ·{' '}
                {result.edits.flatMap((x) => x.numbers).join(', ')}
              </p>
            )}
          </div>
        )}
        {stale && (
          <span className="danger">
            {t(
              'O texto mudou. Feche e selecione o trecho de novo.',
              'Source changed. Close and select the passage again.',
            )}
          </span>
        )}
        {err && (
          <span role="alert" className="danger">
            {err}
          </span>
        )}
        <div className="row wrap">
          <Btn disabled={saving} onClick={close}>
            {result ? t('Rejeitar', 'Reject') : t('Cancelar', 'Cancel')}
          </Btn>
          <span className="grow" />
          {busy ? (
            <Btn icon={Square} onClick={() => control.current?.abort()}>
              {t('Interromper', 'Stop')}
            </Btn>
          ) : (
            <Btn
              disabled={!prompt.trim() || stale || saving}
              className={result ? 'border' : 'primary'}
              icon={result ? RefreshCw : WandSparkles}
              onClick={generate}
            >
              {result ? t('Tentar de novo', 'Retry') : t('Gerar proposta', 'Generate proposal')}
            </Btn>
          )}
          {!!result?.edits.length && (
            <>
              <Btn
                disabled={stale || saving || a.busy}
                className="border"
                icon={Play}
                onClick={() => accept(true)}
              >
                {t('Aplicar e compilar', 'Apply and compile')}
              </Btn>
              <Btn disabled={stale || saving} icon={Check} className="primary" onClick={() => accept(false)}>
                {t('Aplicar', 'Apply')}
              </Btn>
            </>
          )}
        </div>
      </div>
    </Modal>
  )
}
