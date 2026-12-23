import React, { useState, useEffect, useRef } from 'react'
import { Btn, leaf, usePref, isImg, parent, Modal, url } from './shared'
import {
  Sparkles,
  X,
  Settings2,
  ArrowUp,
  Square,
  Check,
  ChevronDown,
  Undo2,
  ClipboardCheck,
  FileText,
  History,
  Paperclip,
  ShieldCheck,
  Copy,
  RefreshCw,
  Trash2,
} from 'lucide-react'
import { ContextPanel, scopes, tasks, filesFor, emptyContext, actions } from './context'
import { BookMarked, FolderOpen, ListChecks, Eye, Plus, ArrowRight, ShieldCheck as Guard } from 'lucide-react'
import { Answer } from './Answer'
import { Maximize2, Minimize2 } from 'lucide-react'
import { ExternalLink } from 'lucide-react'
import { Pdf } from './Pdf'
import { Compare } from './Compare'
import './agent.css'
import { diffWordsWithSpace } from 'diff'
export function Diff({ before, after }: any) {
  return (
    <div className="diff">
      {diffWordsWithSpace(before, after).map((s, i) =>
        s.added ? (
          <ins key={i}>{s.value}</ins>
        ) : s.removed ? (
          <del key={i}>{s.value}</del>
        ) : (
          <span key={i}>{s.value}</span>
        ),
      )}
    </div>
  )
}
const defaults = { Codex: '', OpenAI: '', Ollama: '', Claude: '', DeepSeek: '', OpenRouter: '', Gemini: '' }
export function Assistant({ a, visible }: any) {
  const { p, active, main, texts, env, t, post, toast, chat, modal, hint } = a
  const [provider, choose] = usePref('provider', 'Codex'),
    [models, setModel] = usePref('models', defaults),
    [key, password] = useState(''),
    [scope, scopeTo] = useState('file'),
    [instructions, remember] = usePref(p + '.instructions', ''),
    [history, saveHistory] = usePref<any[]>(p + '.chat', []),
    [prompt, write] = useState(''),
    [settings, config] = useState(false),
    [loading, busy] = useState(false),
    [attach, add] = useState(false),
    [log, include] = useState(false),
    [past, sendPast] = useState(false),
    [proof, proofResult] = useState<any>(),
    [checking, testing] = useState(false),
    [approved, undo] = useState<any>(),
    [error, fail] = useState('')
  const ctrl = useRef<AbortController>(null),
    bottom = useRef<HTMLDivElement>(null),
    input = useRef<HTMLTextAreaElement>(null)
  const [expanded, expand] = useState(false),
    [highlight, showDiff] = useState(false)
  const rootRef = useRef(main)
  rootRef.current = main
  const [opt, change] = useState<any>(emptyContext),
    [access, manage] = useState(false),
    [inspect, inspectContext] = useState(false)
  const [mode, setMode] = useState('auto'),
    [task, setTask] = useState('chat'),
    [showActions, showMenu] = useState(false),
    [selectedLog, selectLog] = useState<any>(),
    [modelMap, customize] = usePref<any>('taskModels', {}),
    [usage, meter] = usePref<any>(p + '.usage', {}),
    [rates, price] = usePref<any>('rates', {}),
    [budget, setBudget] = usePref<number>(p + '.budget', 0)
  const model = modelMap[provider + '.' + task] || models[provider]
  const rateKey = provider + '.' + model
  const costs = rates[rateKey] || {}
  const spending: any = Object.values(usage).reduce((s: number, r: any) => s + (r.cost || 0), 0)
  const selection = Object.hasOwn(texts, active) && !isImg(active) ? a.pos.text : ''
  const currentLog = selectedLog || a.logs.find((l) => l.main === main)
  const available = visible ? filesFor(a, scope, opt, selection) : {}
  const options = actions(t)
  function prepare(idx) {
    const [id, label, prompt] = options[idx]
    setTask(id)
    write(prompt)
    showMenu(false)
    setMode(idx === 10 ? 'plan' : idx < 6 || idx === 9 ? 'edit' : 'consult')
    include(false)
    selectLog(null)
    add(false)
    if (idx === 9) {
      include(true)
      selectLog(null)
      scopeTo('document')
    } else if (id === 'study') {
      scopeTo('none')
      manage(true)
    } else if (idx === 5) scopeTo('file')
    else scopeTo(selection ? 'selection' : 'document')
    setTimeout(() => input.current?.focus(), 50)
  }
  useEffect(() => {
    if (visible && hint) {
      include(false)
      selectLog(null)
      add(false)
      config(false)
      write(hint.prompt || hint)
      a.suggest(null)
      setMode(hint.mode || 'edit')
      setTask(hint.task || 'write')
      scopeTo(hint.scope || (selection ? 'selection' : 'file'))
      if (hint.log) {
        include(true)
        selectLog(hint.log)
      }
      setTimeout(() => input.current?.focus(), 50)
    }
  }, [visible, hint])
  useEffect(() => {
    add(false)
  }, [active])
  useEffect(() => {
    proofResult(null)
    selectLog(null)
    include(false)
    change((old) => ({ ...old, newFiles: [], pages: [], pdfFiles: [], excerpts: [] }))
    manage(false)
  }, [main])
  useEffect(() => {
    if (visible) {
      const last =
        bottom.current?.parentElement?.querySelector('.turn:last-of-type') ||
        bottom.current?.parentElement?.querySelectorAll('.turn')?.item(history.length - 1)
      if (loading || !last) bottom.current?.scrollIntoView({ block: 'end' })
      else last.scrollIntoView({ block: 'start' })
    }
  }, [history, visible, loading])
  useEffect(() => () => ctrl.current?.abort(), [])
  const values = Object.fromEntries(
    Object.entries(available).map(([n, s]) => [n, String(s).replaceAll('\r\n', '\n')]),
  )
  const context = {
    files: values,
    mode,
    task,
    editable:
      mode === 'consult' || mode === 'plan'
        ? []
        : Object.keys(values).filter((n) => !opt.readonly.includes(n)),
    newFiles:
      mode === 'consult' || mode === 'plan'
        ? []
        : opt.newFiles.filter((n) => !a.files.some((f) => f.name === n)),
    pages: opt.pages,
    excerpts: opt.excerpts.map(({ name, line, text }) => ({ name, line, text })),
    selection: Object.hasOwn(values, active) ? selection : undefined,
    cursor:
      Object.hasOwn(values, active) && scope !== 'selection'
        ? { name: active, line: a.pos.line, column: a.pos.col, offset: a.pos.from }
        : undefined,
    main: ['document', 'project'].includes(scope) ? main : undefined,
    paths: scope === 'project' ? a.files.map((f) => f.name) : undefined,
    instructions,
    build: log && currentLog ? { name: currentLog.main, log: currentLog.log.slice(-9000) } : undefined,
    previous: (past ? history.slice(-3) : []).map((h) => [h.q, h.answer?.slice(0, 3000)]),
  }
  const length = JSON.stringify(context).length
  const image = provider === 'Codex' && /\.(png|jpe?g|webp)$/i.test(active)
  const remaining = budget ? budget - spending : null
  React.useLayoutEffect(() => {
    const chosen = modelMap[provider + '.write'] || models[provider]
    const name = provider + '.' + chosen
    const prices = rates[name] || {}
    a.pen.current = {
      provider,
      model: chosen,
      instructions,
      async generate({ text, file, point, prompt }, signal) {
        if (loading) throw Error(t('Aguarde o pedido em andamento.', 'Wait for the current request.'))
        if (opt.readonly.includes(file))
          throw Error(t('Este arquivo está marcado como somente leitura.', 'File is read-only.'))
        if (provider !== 'Codex' && (!chosen || (!key && provider !== 'Ollama')))
          throw Error(t('Configure o provedor no Assistente IA.', 'Configure the AI provider first.'))
        const snippet = {
          files: { [file]: text },
          editable: [file],
          newFiles: [],
          mode: 'edit',
          task: 'write',
          cursor: { name: file, offset: point },
          instructions,
        }
        const length = JSON.stringify(snippet).length + prompt.length
        if (length > 220000) throw Error(t('Selecione um trecho menor.', 'Select a shorter passage.'))
        if (
          remaining !== null &&
          !['Codex', 'Ollama'].includes(provider) &&
          (!prices.input || !prices.output || remaining <= 0 || remaining < (length * prices.input) / 1e6)
        )
          throw Error(t('Confira as tarifas e o limite.', 'Check rates and spending limit.'))
        const response = await post(
          'ai',
          {
            provider,
            model: chosen,
            key,
            context: snippet,
            prompt:
              prompt +
              '\nReturn a concrete edit for this passage. Preserve all LaTeX commands, citations and facts. Use exact before strings.',
            lang: a.lang === 'pt' ? 'Portuguese' : 'English',
          },
          signal,
        )
        const u = response.usage || {},
          input = u.input_tokens ?? u.prompt_tokens ?? 0,
          output = u.output_tokens ?? u.completion_tokens ?? 0
        const cost = ['Codex', 'Ollama'].includes(provider)
          ? 0
          : (input * (prices.input || 0) + output * (prices.output || 0)) / 1e6
        meter((old) => ({
          ...old,
          [name]: { tokens: (old[name]?.tokens || 0) + input + output, cost: (old[name]?.cost || 0) + cost },
        }))
        const id = crypto.randomUUID()
        saveHistory((h) => [
          ...h.slice(-29),
          {
            id,
            q: prompt,
            answer: response.answer,
            usage: u,
            provider,
            model: chosen,
            main,
            mode: 'edit',
            task: 'write',
            cost,
            edits: [],
            inline: file,
          },
        ])
        return { ...response, id }
      },
      accept(file, original, id) {
        undo({ original: { [file]: original }, changed: { [file]: a.live.current.texts[file] } })
        saveHistory((h) => h.map((turn) => (turn.id === id ? { ...turn, applied: true } : turn)))
      },
    }
  })
  async function send() {
    if (loading || !prompt.trim()) return
    if (scope === 'selection' && !selection) return toast(t('Selecione um trecho', 'Select text'))
    if (length > 220000)
      return fail(t('Reduza o contexto para 220 mil caracteres', 'Reduce context to 220k characters'))
    if (remaining !== null && provider !== 'Codex' && provider !== 'Ollama') {
      if (!costs.input || !costs.output || remaining <= 0 || remaining < (length * costs.input) / 1e6)
        return fail(
          t(
            'Confira as tarifas e o limite de gastos nas preferências.',
            'Check rates and spending threshold.',
          ),
        )
    }
    if (provider !== 'Codex' && (!model || (!key && provider !== 'Ollama'))) {
      config(true)
      return
    }
    busy(true)
    fail('')
    ctrl.current = new AbortController()
    const q = prompt
    write('')
    try {
      const result = await post(
        'ai',
        {
          context,
          prompt: q,
          provider,
          key,
          model,
          lang: a.lang === 'pt' ? 'Portuguese' : 'English',
          image: attach && image ? active : undefined,
        },
        ctrl.current.signal,
      )
      const u = result.usage || {}
      const incoming = u.input_tokens ?? u.prompt_tokens ?? 0,
        outgoing = u.output_tokens ?? u.completion_tokens ?? 0
      const cost =
        provider === 'Codex' || provider === 'Ollama'
          ? 0
          : (incoming * (costs.input || 0) + outgoing * (costs.output || 0)) / 1e6
      meter((old) => ({
        ...old,
        [rateKey]: {
          tokens: (old[rateKey]?.tokens || 0) + incoming + outgoing,
          cost: (old[rateKey]?.cost || 0) + cost,
        },
      }))
      const edits = (result.edits || [])
        .filter((e) => (e.create ? context.newFiles.includes(e.name) : context.editable.includes(e.name)))
        .map((e) => {
          const original = texts[e.name]?.replaceAll('\r\n', '\n') || ''
          const normalized = e.before.replaceAll('\r\n', '\n')
          const origin =
            scope === 'selection' ? a.pos.from + selection.indexOf(normalized) : original.indexOf(normalized)
          return { ...e, anchor: origin }
        })
      const citations = (result.citations || []).map((c) =>
        scope === 'selection' && !c.excerpt && c.name === active && c.line
          ? {
              ...c,
              line:
                c.line +
                (texts[active].replaceAll('\r\n', '\n').slice(0, a.pos.from).match(/\n/g) || []).length,
            }
          : c,
      )
      saveHistory((h) => [
        ...h.slice(-29),
        { q, ...result, citations, edits, provider, model, cost, id: crypto.randomUUID(), main, mode, task },
      ])
      change((old) => ({ ...old, pages: [], pdfFiles: [], excerpts: [] }))
      add(false)
      if (opt.pages.length)
        toast(
          t(
            'Páginas processadas. Para reenviar, selecione novamente.',
            'Pages processed. Select again to resend.',
          ),
        )
    } catch (e: any) {
      write(q)
      fail(e.name === 'AbortError' ? t('Cancelado', 'Cancelled') : e.message)
    } finally {
      busy(false)
    }
  }
  async function decide(i, index, accept, trial = false) {
    const items = history[i].edits
    const changed: any = {},
      original: any = {}
    const selected = items.filter((e, j) => !e.status && (index === -1 || j === index))
    if (!selected.length) return
    if (accept) {
      for (const e of selected.slice().sort((x, y) => y.anchor - x.anchor)) {
        const initial = a.live.current.texts[e.name]
        if (e.create) {
          if (Object.hasOwn(a.live.current.texts, e.name) || a.files.some((f) => f.name === e.name))
            return toast(t('Arquivo já existente', 'File exists'))
          original[e.name] = null
          changed[e.name] = e.after
          continue
        }
        if (initial == null) return toast(t('Arquivo não encontrado', 'Missing file'))
        const current = (changed[e.name] ?? initial).replaceAll('\r\n', '\n'),
          before = e.before.replaceAll('\r\n', '\n')
        const offset =
          current.slice(e.anchor, e.anchor + before.length) === before
            ? e.anchor
            : current.split(before).length === 2
              ? current.indexOf(before)
              : -1
        if (offset < 0 || !before)
          return toast(
            t('Trecho modificado ou ambíguo. Peça nova análise.', 'Modified or ambiguous. Ask again.'),
          )
        original[e.name] = initial
        changed[e.name] =
          current.slice(0, offset) + e.after.replaceAll('\r\n', '\n') + current.slice(offset + before.length)
      }
      if (
        !trial &&
        selected.some((e) => e.numbers?.length) &&
        !confirm(
          t(
            'A proposta introduz números ausentes do contexto. Você verificou as fontes e deseja aplicar?',
            'New numbers were not found in context. Have you verified them and want to proceed?',
          ),
        )
      )
        return
    }
    if (trial) {
      testing(true)
      try {
        await a.flush()
        if (history[i].main && history[i].main !== main)
          return toast(
            t('Abra o documento da proposta', 'Open the proposed document') + ' • ' + history[i].main,
          )
        const r = await post('compile', { preview: changed, engine: a.engine, docker: a.docker })
        if (main === rootRef.current) {
          showDiff(false)
          proofResult(r)
        }
      } finally {
        testing(false)
      }
      return
    }
    if (accept) {
      await a.apply(changed, 'IA • ' + history[i].q.slice(0, 60), original)
      undo({
        original,
        changed: Object.fromEntries(Object.keys(changed).map((k) => [k, a.live.current.texts[k]])),
      })
    }
    saveHistory((h) =>
      h.map((m, k) =>
        k !== i
          ? m
          : {
              ...m,
              edits: items.map((e, j) =>
                e.status || (index !== -1 && index !== j) ? e : { ...e, status: accept ? '✓' : '×' },
              ),
            },
      ),
    )
  }
  const quick = [
    t('Revisar escrita acadêmica', 'Review academic writing'),
    t('Explicar erros de compilação', 'Explain build errors'),
    t('Sugerir melhorias no trecho', 'Improve selection'),
    t('Gerar resumo', 'Write abstract'),
  ]
  return (
    <aside
      className={'assistant col ' + (expanded ? 'expanded' : '')}
      style={{ display: visible ? 'flex' : 'none' }}
    >
      <div className="bar">
        <Sparkles size={17} className="purple" />
        <strong>{t('Assistente IA', 'AI assistant')}</strong>
        <span className="grow" />
        {!a.windows.frames.ai && (
          <Btn
            className="desktop"
            icon={ExternalLink}
            label={t('Separar assistente', 'Detach assistant')}
            onClick={() => a.windows.open('ai')}
          />
        )}
        <Btn
          className="desktop"
          label={t('Expandir conversa', 'Expand conversation')}
          icon={expanded ? Minimize2 : Maximize2}
          onClick={() => expand(!expanded)}
        />
        <Btn
          label={t('Limpar conversa', 'Clear chat')}
          icon={Trash2}
          onClick={() => {
            if (confirm(t('Limpar conversa local?', 'Clear local chat?'))) saveHistory([])
          }}
        />
        <Btn
          label={t('Provedor e memória', 'Provider and memory')}
          icon={Settings2}
          active={settings}
          onClick={() => config(!settings)}
        />
        <Btn
          icon={X}
          label="Close"
          onClick={() => {
            a.windows.close('ai')
            chat(false)
          }}
        />
      </div>
      {access && (
        <ContextPanel {...{ a, scope, scopeTo, opt, change, selection, mode }} close={() => manage(false)} />
      )}
      {inspect && (
        <Modal wide title={t('Conteúdo a enviar', 'Outgoing content')} close={() => inspectContext(false)}>
          <div className="stack">
            <small>
              {provider} • {model || 'Codex'} • {length} {t('caracteres', 'characters')}
            </small>
            <pre className="log">
              {JSON.stringify({ context, prompt, image: image && attach ? active : undefined }, null, 2)}
            </pre>
          </div>
        </Modal>
      )}
      {proof && (
        <Modal
          title={
            proof.ok ? t('Comparar proposta', 'Compare proposal') : t('Falha na proposta', 'Proposal failed')
          }
          close={() => proofResult(null)}
          wide
        >
          <small>
            {t(
              'Teste em uma cópia. Seus arquivos permanecem intactos.',
              'Staged build. Your files remain unchanged.',
            )}{' '}
            • {proof.engine} • {proof.duration} ms
          </small>
          {proof.ok && a.pdf > 0 && (
            <Btn active={highlight} className="border" onClick={() => showDiff(!highlight)}>
              {highlight ? t('Lado a lado', 'Side by side') : t('Destacar diferenças', 'Highlight changes')}
            </Btn>
          )}
          {proof.ok && highlight && a.pdf > 0 ? (
            <Compare
              t={t}
              before={url('pdf', { p, main, v: a.pdf })}
              after={url('pdf', { p, main, trial: '1', v: proof.time })}
            />
          ) : proof.ok ? (
            <div className="proof">
              {a.pdf > 0 && (
                <div className="col">
                  <strong>{t('Última compilação', 'Last build')}</strong>
                  <Pdf
                    embedded
                    a={{ ...a, active: 'original.pdf' }}
                    src={url('pdf', { p, main, v: a.pdf })}
                  />
                </div>
              )}
              <div className="col">
                <strong>{t('Proposta', 'Proposal')}</strong>
                <Pdf
                  embedded
                  a={{ ...a, active: 'preview.pdf' }}
                  src={url('pdf', { p, main, trial: '1', v: proof.time })}
                />
              </div>
            </div>
          ) : (
            <pre className="log">{proof.log}</pre>
          )}
        </Modal>
      )}
      {settings ? (
        <div className="stack provider">
          <label>
            {t('Provedor', 'Provider')}
            <select
              value={provider}
              onChange={(e) => {
                choose(e.target.value)
                password('')
              }}
            >
              {Object.keys(defaults).map((n) => (
                <option key={n} value={n}>
                  {n === 'Codex' ? 'ChatGPT • Codex' : n}
                </option>
              ))}
            </select>
          </label>
          {provider === 'Codex' ? (
            <p>
              {env.codex
                ? t(
                    'Login do ChatGPT detectado no Codex. Utiliza a cota do seu plano.',
                    'ChatGPT login detected in Codex. Uses plan allowance.',
                  )
                : t('Faça login com codex login e reinicie o Lume.', 'Run codex login and restart Lume.')}
            </p>
          ) : provider === 'Ollama' ? (
            <small>http://127.0.0.1:11434</small>
          ) : (
            <label>
              {t('Chave da API • somente nesta sessão', 'API key • session only')}
              <input
                type="password"
                autoComplete="off"
                value={key}
                onChange={(e) => password(e.target.value)}
              />
            </label>
          )}
          <label>
            {t('Modelo', 'Model')}
            <input
              value={models[provider]}
              placeholder={provider === 'Codex' ? t('Padrão do Codex', 'Codex default') : 'ID'}
              onChange={(e) => setModel({ ...models, [provider]: e.target.value })}
            />
          </label>
          <label>
            {t('Instruções do projeto', 'Project instructions')}
            <textarea rows={6} value={instructions} onChange={(e) => remember(e.target.value)} />
          </label>
          <label className="row">
            <input type="checkbox" checked={past} onChange={() => sendPast(!past)} />
            {t('Incluir as três últimas trocas', 'Include last three turns')}
          </label>
          <small>
            {t(
              'Instruções e contexto acompanham a pergunta. O histórico fica neste navegador. APIs podem ter cobrança separada.',
              'Instructions and chosen context are included. History stays in this browser. APIs may incur charges.',
            )}
          </small>
          <details className="modelDetails">
            <summary>{t('Modelos por tarefa', 'Models by task')}</summary>
            {Object.entries(tasks(t)).map(([id, label]: any) => (
              <label key={id}>
                {label}
                <input
                  value={modelMap[provider + '.' + id] || ''}
                  placeholder={models[provider] || 'Auto'}
                  onChange={(e) => customize({ ...modelMap, [provider + '.' + id]: e.target.value })}
                />
              </label>
            ))}
          </details>
          <details className="modelDetails">
            <summary>
              {t('Consumo do projeto', 'Project usage')} · US$ {spending.toFixed(4)}
            </summary>
            {Object.entries(usage).map(([k, u]: any) => (
              <small key={k}>
                {k} · {u.tokens} tokens · US$ {u.cost.toFixed(4)}
                <br />
              </small>
            ))}
            {!['Codex', 'Ollama'].includes(provider) && (
              <>
                <small>
                  {t('Tarifa informada por milhão de tokens para', 'Rates per million tokens for')} {model}
                </small>
                {['input', 'output'].map((n) => (
                  <label key={n}>
                    US$ · {n}
                    <input
                      type="number"
                      min="0"
                      value={costs[n] ?? ''}
                      onChange={(e) =>
                        price({ ...rates, [rateKey]: { ...costs, [n]: Math.max(0, +e.target.value) } })
                      }
                    />
                  </label>
                ))}
                <label>
                  {t('Limite estimado • US$ • 0 desativa', 'Estimated limit • USD • 0 disables')}
                  <input
                    type="number"
                    min="0"
                    value={budget}
                    onChange={(e) => setBudget(Math.max(0, +e.target.value))}
                  />
                </label>
              </>
            )}
            <small>
              {t(
                'Estimativa local conforme tokens informados pelo provedor. Bloqueia novas consultas ao atingir o limite. Uma resposta pode ultrapassá-lo. Não inclui cobrança de assinatura.',
                'Local estimate from provider token counts. New queries are blocked after the threshold. One response may exceed it. Subscription excluded.',
              )}
            </small>
          </details>
          <Btn className="primary" onClick={() => config(false)}>
            OK
          </Btn>
        </div>
      ) : (
        <>
          <div className="messages grow">
            {!history.length && (
              <div className="intro">
                <Sparkles size={26} />
                <h2>{t('Como posso ajudar?', 'How can I help?')}</h2>
                <p>
                  {t(
                    'Selecione um trecho ou escolha os arquivos abaixo. Você decide quais alterações aplicar.',
                    'Select text or choose files below. You approve every change.',
                  )}
                </p>
                {quick.map((s, i) => (
                  <Btn
                    key={s}
                    className="border"
                    onClick={() => {
                      write(s + (i === 2 ? ' e propor edição.' : ''))
                      if (i === 1) include(true)
                      input.current?.focus()
                    }}
                  >
                    {s}
                  </Btn>
                ))}
                <Btn icon={ClipboardCheck} onClick={() => modal('review')}>
                  {t('Revisão científica', 'Scientific review')}
                </Btn>
              </div>
            )}
            {visible &&
              history.map((h, i) => (
                <div className="turn" key={i}>
                  <div className="question">{h.q}</div>
                  <small>
                    {h.provider} {h.inline && ' · ' + leaf(h.inline) + (h.applied ? ' ✓' : '')}
                    {h.usage &&
                      ' • ' +
                        ((h.usage.input_tokens ?? h.usage.prompt_tokens ?? 0) +
                          (h.usage.output_tokens ?? h.usage.completion_tokens ?? 0)) +
                        ' tokens'}
                  </small>
                  <Answer
                    key={h.id || i}
                    a={a}
                    value={h.answer}
                    id={h.id || String(i) + '-' + h.q.slice(0, 24)}
                  />
                  {h.citations?.map((c, j) => (
                    <button
                      key={j}
                      className="evidence"
                      onClick={() =>
                        c.page
                          ? a.openPage(c.name, c.page)
                          : a.files.some((f) => f.name === c.name)
                            ? a.go(c.name, c.line)
                            : toast(t('Arquivo não encontrado', 'Missing file'))
                      }
                    >
                      <strong>
                        {leaf(c.name)} ·{' '}
                        {c.page ? 'p. ' + c.page : c.line ? 'L' + c.line : t('Fonte', 'Source')}
                      </strong>
                      {c.quote}
                    </button>
                  ))}
                  {h.blocked?.map((reason, j) => (
                    <p key={j} className="danger">
                      {t('Proposta descartada', 'Proposal skipped')} • {reason}
                    </p>
                  ))}
                  {h.mode === 'plan' && (
                    <Btn
                      className="soft"
                      onClick={() => {
                        write(
                          t(
                            'Proponha as alterações deste plano com diffs.',
                            'Propose the edits from this plan.',
                          ) +
                            '\n' +
                            h.answer,
                        )
                        setMode('edit')
                        manage(true)
                      }}
                    >
                      {t('Preparar alterações', 'Prepare changes')}
                    </Btn>
                  )}
                  {h.edits?.map((e, j) => (
                    <section className="proposal" key={j}>
                      <b>
                        {e.create ? '+ ' : ''}
                        {e.name} {e.status}
                      </b>
                      <p>{e.reason}</p>
                      {e.numbers?.length > 0 && (
                        <p className="danger">
                          {t('Conferir novos valores', 'Check new values')} • {e.numbers.join(', ')}
                        </p>
                      )}
                      <Diff {...e} />
                      {!e.status && (
                        <div className="row">
                          <Btn onClick={() => decide(i, j, false)}>{t('Rejeitar', 'Reject')}</Btn>
                          <Btn className="primary" onClick={() => decide(i, j, true)}>
                            {t('Aceitar', 'Accept')}
                          </Btn>
                        </div>
                      )}
                    </section>
                  ))}
                  {h.edits?.some((e) => !e.status) && (
                    <Btn
                      className="border"
                      icon={FileText}
                      disabled={checking || a.busy}
                      onClick={() => decide(i, -1, true, true)}
                    >
                      {checking ? t('Testando…', 'Testing…') : t('Testar no PDF', 'Test in PDF')}
                    </Btn>
                  )}
                  {h.edits?.filter((e) => !e.status).length > 1 && (
                    <Btn className="border" onClick={() => decide(i, -1, true)}>
                      {t('Aceitar todas', 'Accept all')}
                    </Btn>
                  )}
                  <Btn
                    label={t('Copiar', 'Copy')}
                    icon={Copy}
                    onClick={() => navigator.clipboard.writeText(h.answer)}
                  />
                  <Btn
                    label={t('Reutilizar pergunta', 'Reuse prompt')}
                    icon={RefreshCw}
                    onClick={() => write(h.q)}
                  />
                </div>
              ))}
            {loading && <p className="purple">{t('Analisando…', 'Analyzing…')}</p>}
            {error && <p className="danger">{error}</p>}
            <div ref={bottom} />
          </div>
          {approved && (
            <Btn
              icon={Undo2}
              onClick={async () => {
                if (Object.keys(approved.changed).some((k) => a.texts[k] !== approved.changed[k]))
                  return modal('history')
                const restore = Object.fromEntries(
                  Object.entries(approved.original).filter(([, v]) => v !== null),
                )
                await a.apply(
                  restore,
                  'Desfazer IA',
                  Object.fromEntries(Object.keys(restore).map((k) => [k, approved.changed[k]])),
                )
                for (const [n, s] of Object.entries(approved.original))
                  if (s === null) await a.file('trash', n, { expected: a.live.current.versions[n] })
                undo(null)
              }}
            >
              {t('Desfazer edição da IA', 'Undo AI edit')}
            </Btn>
          )}
          {showActions && (
            <div className="actionList">
              {options.map(([id, s], i) => (
                <button key={i} onClick={() => prepare(i)}>
                  <span>{s}</span>
                  <small>{tasks(t)[id]}</small>
                </button>
              ))}
            </div>
          )}
          <div className="composer">
            <div className="row aiControls">
              <Btn
                label={t('Ações de IA', 'AI actions')}
                active={showActions}
                onClick={() => showMenu(!showActions)}
                icon={Sparkles}
                size={15}
              >
                {t('Ações', 'Actions')}
              </Btn>
              <select
                aria-label={t('Modo da IA', 'AI mode')}
                value={mode}
                onChange={(e) => setMode(e.target.value)}
              >
                <option value="auto">Auto</option>
                <option value="consult">{t('Consultar', 'Consult')}</option>
                <option value="plan">{t('Planejar', 'Plan')}</option>
                <option value="edit">{t('Editar', 'Edit')}</option>
              </select>
              <Btn
                label={t('Contexto e permissões', 'Context and permissions')}
                icon={FolderOpen}
                onClick={() => manage(true)}
              />
              <Btn
                label={t('Conferir envio', 'Inspect context')}
                icon={Eye}
                onClick={() => inspectContext(true)}
              />
            </div>
            <div className="row">
              <select
                aria-label={t('Contexto', 'Context')}
                value={scope}
                onChange={(e) => {
                  scopeTo(e.target.value)
                  if (e.target.value === 'custom') manage(true)
                  if (e.target.value === 'none') {
                    change(emptyContext)
                    add(false)
                    include(false)
                  }
                }}
              >
                {Object.entries(scopes(t)).map(([k, v]: any) => (
                  <option key={k} value={k}>
                    {k === 'file' ? leaf(active) || v : v}
                  </option>
                ))}
              </select>
              <Btn active={log} onClick={() => include(!log)}>
                Log
              </Btn>
              {image && <Btn active={attach} icon={Paperclip} onClick={() => add(!attach)} />}
            </div>
            <textarea
              ref={input}
              rows={3}
              placeholder={t('Pergunte ao assistente…', 'Ask the assistant…')}
              value={prompt}
              onChange={(e) => write(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault()
                  send()
                }
              }}
            />
            <div className="row">
              <button className="row" onClick={() => config(true)}>
                {provider === 'Codex' ? 'ChatGPT • Codex' : provider}
                <ChevronDown size={14} />
              </button>
              <span className="grow" />
              <Btn
                className="primary"
                label={t('Enviar', 'Send')}
                icon={loading ? Square : ArrowUp}
                onClick={loading ? () => ctrl.current?.abort() : send}
              />
            </div>
          </div>
          <small className="privacy">
            {opt.excerpts.length > 0 && opt.excerpts.length + t(' trechos · ', ' excerpts · ')}
            {opt.pages.length > 0 && opt.pages.length + ' p. · '}
            {opt.newFiles.length > 0 && '+' + opt.newFiles.length + ' · '}
            {Object.keys(values).length}{' '}
            {Object.keys(values).length === 1 ? t('arquivo', 'file') : t('arquivos', 'files')} •{' '}
            {Math.ceil(JSON.stringify(context).length / 1000)}k {t('caracteres', 'characters')} •{' '}
            {provider === 'Ollama' ? 'Local' : t('Externo', 'External')}
          </small>
        </>
      )}
    </aside>
  )
}
