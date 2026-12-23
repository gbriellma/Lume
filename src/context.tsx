import React, { useState } from 'react'
import { Btn, Modal, leaf, isPdf } from './shared'
import { Plus, Trash2, ArrowRight, FileText, ShieldCheck, ChevronDown, Check } from 'lucide-react'
import * as pdf from 'pdfjs-dist'
import { PassagePicker } from './PassagePicker'
import { dependencies } from './roots'

export const scopes = (t) => ({
  file: t('Arquivo ativo', 'Active file'),
  selection: t('Seleção', 'Selection'),
  document: t('Documento e seções', 'Document and sections'),
  custom: t('Arquivos escolhidos', 'Selected files'),
  project: t('Projeto • textos', 'Project • text'),
  none: t('Sem arquivos', 'No files'),
})
export const tasks = (t) => ({
  chat: t('Conversa', 'Chat'),
  write: t('Escrita', 'Writing'),
  review: t('Revisão', 'Review'),
  latex: 'LaTeX',
  study: t('Literatura', 'Literature'),
})
export const actions = (t) => [
  [
    'write',
    t('Revisar gramática', 'Check grammar'),
    t(
      'Corrija gramática, concordância e pontuação sem alterar o sentido ou os comandos. Proponha as edições.',
      'Correct grammar and punctuation. Preserve meaning and commands. Propose edits.',
    ),
  ],
  [
    'write',
    t('Refinar escrita acadêmica', 'Academic style'),
    t(
      'Refine o estilo acadêmico mantendo minha voz, todos os dados e citações. Proponha alterações.',
      'Refine academic style while preserving voice, data and citations. Propose edits.',
    ),
  ],
  [
    'write',
    t('Reduzir extensão', 'Shorten'),
    t(
      'Reduza em aproximadamente 20% preservando as informações técnicas. Proponha a edição.',
      'Shorten by about 20%, retaining technical information. Propose edits.',
    ),
  ],
  [
    'write',
    t('Traduzir para inglês', 'Translate to English'),
    t(
      'Traduza para inglês acadêmico. Preserve fórmulas, nomes, labels, citações e macros. Proponha a edição.',
      'Translate to academic English and propose edits preserving formulas, names, labels, citations and macros.',
    ),
  ],
  [
    'write',
    t('Traduzir para português', 'Translate to Portuguese'),
    t(
      'Traduza para português brasileiro acadêmico preservando macros e símbolos. Proponha a edição.',
      'Translate to Brazilian Portuguese preserving macros and symbols. Propose edits.',
    ),
  ],
  [
    'write',
    t('Continuar no cursor', 'Continue at cursor'),
    t(
      'Continue com uma frase no cursor sem inventar dados. Proponha uma inserção preservando integralmente o texto existente.',
      'Continue with one sentence at the cursor. Preserve all existing text and do not invent data.',
    ),
  ],
  [
    'write',
    t('Resumo e palavras-chave', 'Abstract and keywords'),
    t(
      'Redija resumo, título e palavras-chave baseados somente no material enviado.',
      'Write abstract, title and keywords using only provided material.',
    ),
  ],
  [
    'review',
    t('Checar números e unidades', 'Check numbers and units'),
    t(
      'Compare números, unidades e siglas entre seções e tabelas. Cite evidências e separe erros verificáveis de sugestões.',
      'Check numbers, units and acronyms in sections and tables. Cite evidence. Separate errors and suggestions.',
    ),
  ],
  [
    'review',
    t('Simular revisão por pares', 'Peer review'),
    t(
      'Simule revisão metodológica, estatística e de reprodutibilidade com severidade, evidências e checklist. Sinalize limitações e incertezas.',
      'Simulate peer review for methods, statistics and reproducibility. Include severity, evidence, uncertainty and checklist.',
    ),
  ],
  [
    'latex',
    t('Corrigir compilação', 'Fix build'),
    t(
      'Identifique a causa raiz no log. Proponha correções mínimas e explique como validar.',
      'Identify root cause in build log. Propose minimal fixes and explain validation.',
    ),
  ],
  [
    'latex',
    t('Reorganizar documento', 'Restructure document'),
    t(
      'Planeje a separação do documento em arquivos por seção. Preserve rótulos, citações e comandos personalizados.',
      'Plan a split into section files preserving references and custom commands.',
    ),
  ],
  [
    'study',
    t('Comparar artigos', 'Compare papers'),
    t(
      'Compare métodos, dados, métricas e limitações dos PDFs anexados. Inclua arquivo, página e trechos de apoio para cada afirmação. Se algo não constar no material indicado, deixe explícito.',
      'Compare methods, data, metrics and limitations. Cite PDF, page and excerpts. Flag missing evidence.',
    ),
  ],
  [
    'study',
    t('Criar tabela de literatura', 'Literature table'),
    t(
      'Organize os artigos em uma tabela de trabalhos relacionados. Cite os trechos e as páginas que sustentam cada resultado.',
      'Prepare a related-work table. Cite the page and supporting excerpt for each result.',
    ),
  ],
]
export const emptyContext = { custom: [], readonly: [], newFiles: [], pages: [], pdfFiles: [], excerpts: [] }
export function filesFor(a, scope, options, selection) {
  const { active, texts, main } = a
  const names = Object.keys(texts).filter((n) =>
    /\.(tex|bib|md|txt|csv|tikz|sty|cls|py|json|tsv|r|m|c|cpp)$/i.test(n),
  )
  const document = scope === 'document' ? dependencies(texts, main) : []
  const keys =
    scope === 'project'
      ? names
      : scope === 'document'
        ? [
            ...document,
            ...names.filter(
              (n) =>
                n.endsWith('.bib') && document.some((f) => texts[f].includes(leaf(n).replace(/\.bib$/, ''))),
            ),
          ]
        : scope === 'custom'
          ? options.custom
          : scope === 'file' || scope === 'selection'
            ? [active]
            : []
  return Object.fromEntries(
    keys.filter((n) => names.includes(n)).map((n) => [n, scope === 'selection' ? selection : texts[n]]),
  )
}
export function ContextPanel({ a, scope, scopeTo, opt, change, close, selection, mode }: any) {
  const { t, texts, main } = a
  const [file, name] = useState(''),
    [loading, busy] = useState(false),
    [filter, search] = useState(''),
    [err, fail] = useState('')
  const [draft, set] = useState(opt),
    [range, pick] = useState(scope)
  const toggle = (k, n) =>
    set({ ...draft, [k]: draft[k].includes(n) ? draft[k].filter((x) => x !== n) : [...draft[k], n] })
  const candidates = Object.keys(filesFor(a, 'project', draft, selection))
  const files = filesFor(a, range, draft, selection)
  const pdfs = [
    ...(a.pdf ? ['@pdf/' + main] : []),
    ...a.files.filter((f) => isPdf(f.name)).map((f) => f.name),
  ]
  function pdfChange(n, field, value) {
    const all = draft.pdfFiles.filter((x) => x.file !== n)
    if (value !== false)
      all.push({
        ...(draft.pdfFiles.find((x) => x.file === n) || { file: n, start: 1, end: 3 }),
        [field]: value,
      })
    set({ ...draft, pdfFiles: all })
  }
  async function save() {
    busy(true)
    fail('')
    try {
      const pages = []
      let total = 0
      for (const part of draft.pdfFiles) {
        const name = part.file
        if (!pdfs.includes(name)) continue
        if (
          !Number.isInteger(part.start) ||
          !Number.isInteger(part.end) ||
          part.start < 1 ||
          part.end < part.start ||
          part.end - part.start > 59
        )
          throw Error(t('Escolha entre 1 e 60 páginas por PDF', 'Choose 1–60 pages per PDF'))
        const task = pdf.getDocument({
          url: name.startsWith('@pdf/')
            ? '/api/pdf?' + new URLSearchParams({ p: a.p, main, v: a.pdf })
            : a.src(name),
          useSystemFonts: true,
        })
        try {
          const d = await task.promise
          if (part.start > d.numPages) throw Error(name + ' • ' + d.numPages + ' ' + t('páginas', 'pages'))
          for (let i = part.start; i <= Math.min(d.numPages, part.end); i++) {
            const text = (await (await d.getPage(i)).getTextContent()).items
              .map((x: any) => x.str || '')
              .join(' ')
              .replace(/\s+/g, ' ')
              .trim()
            if (text) pages.push({ file: name, page: i, text })
            if ((total += text.length) > 200000)
              throw Error(t('Reduza o intervalo de páginas', 'Reduce page range'))
          }
        } finally {
          await task.destroy()
        }
      }
      if (draft.pdfFiles.length && !pages.length)
        throw Error(
          t(
            'PDF sem texto extraível. Confira a seleção ou use OCR externo.',
            'No extractable text in selected pages.',
          ),
        )
      scopeTo(range)
      change({ ...draft, pages })
      close()
    } catch (e: any) {
      fail(e.message)
    } finally {
      busy(false)
    }
  }
  return (
    <Modal wide title={t('Contexto e permissões', 'Context and permissions')} close={close}>
      <div className="stack">
        <select aria-label="Context" value={range} onChange={(e) => pick(e.target.value)}>
          {Object.entries(scopes(t)).map(([k, v]: any) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <small>
          {t(
            'Escolha o que enviar. A IA só poderá propor edições nos arquivos marcados para edição. Toda gravação exige aceite.',
            'Choose data to send and files open to proposals. All writes require approval.',
          )}
        </small>
        {range !== 'none' && (
          <>
            <input
              placeholder={t('Filtrar arquivos…', 'Filter files…')}
              value={filter}
              onChange={(e) => search(e.target.value)}
            />
            <div className="accessList">
              {(range === 'custom' ? candidates : Object.keys(files))
                .filter((n) => n.toLowerCase().includes(filter.toLowerCase()))
                .map((n) => (
                  <div key={n} className="row">
                    <label className="row grow">
                      {range === 'custom' && (
                        <input
                          type="checkbox"
                          checked={draft.custom.includes(n)}
                          onChange={() => toggle('custom', n)}
                        />
                      )}
                      <span className="truncate" title={n}>
                        {n}
                      </span>
                    </label>
                    {Object.hasOwn(files, n) && (
                      <label className="row">
                        <input
                          type="checkbox"
                          checked={!draft.readonly.includes(n)}
                          onChange={() => toggle('readonly', n)}
                        />
                        {t('Editar', 'Edit')}
                      </label>
                    )}
                  </div>
                ))}
            </div>
          </>
        )}
        <PassagePicker a={a} draft={draft} set={set} />
        <b>{t('Novos arquivos autorizados', 'Allowed new files')}</b>
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault()
            const n = file.trim()
            if (
              !/^[\p{L}\p{N}_ -][\p{L}\p{N}_ ./-]*\.(tex|bib|md|csv|txt)$/iu.test(n) ||
              n.split('/').some((x) => !x || x.startsWith('.')) ||
              draft.newFiles.includes(n) ||
              a.files.some((f) => f.name.toLowerCase() === n.toLowerCase())
            )
              return fail(t('Use um caminho novo e válido.', 'Choose a valid new path.'))
            toggle('newFiles', n)
            name('')
            fail('')
          }}
        >
          <input placeholder="secoes/metodo.tex" value={file} onChange={(e) => name(e.target.value)} />
          <Btn icon={Plus} className="border">
            {t('Autorizar', 'Allow')}
          </Btn>
        </form>
        {draft.newFiles.map((n) => (
          <div className="row" key={n}>
            <span className="grow">{n}</span>
            <Btn icon={Trash2} onClick={() => toggle('newFiles', n)} />
          </div>
        ))}
        <b>{t('Artigos e páginas em PDF', 'Papers and PDF pages')}</b>
        <small>
          {t(
            'O Lume extrai o texto localmente. Apenas as páginas marcadas irão na próxima mensagem.',
            'Text is extracted locally. Only marked pages accompany the next message.',
          )}
        </small>
        <div className="accessList">
          {pdfs.map((n) => {
            const part = draft.pdfFiles.find((x) => x.file === n)
            return (
              <div key={n} className="row">
                <label className="row grow">
                  <input type="checkbox" checked={!!part} onChange={() => pdfChange(n, 'checked', !part)} />
                  <span className="truncate">
                    {n.startsWith('@pdf/') ? t('PDF compilado', 'Compiled PDF') + ' · ' + main : n}
                  </span>
                </label>
                {part && (
                  <>
                    {['start', 'end'].map((key, i) => (
                      <label key={key} className="row">
                        {i ? t('até', 'to') : t('de', 'from')}
                        <input
                          style={{ maxWidth: 68 }}
                          type="number"
                          min={1}
                          value={part[key]}
                          onChange={(e) => pdfChange(n, key, +e.target.value)}
                        />
                      </label>
                    ))}
                  </>
                )}
              </div>
            )
          })}
        </div>
        {err && <p className="danger">{err}</p>}
        <div className="row end">
          <Btn
            disabled={loading}
            onClick={() => {
              set(emptyContext)
              pick('none')
            }}
          >
            {t('Limpar', 'Clear')}
          </Btn>
          <Btn disabled={loading} icon={Check} className="primary" onClick={save}>
            {loading ? t('Lendo PDFs…', 'Reading…') : t('Confirmar contexto', 'Confirm context')}
          </Btn>
        </div>
      </div>
    </Modal>
  )
}
