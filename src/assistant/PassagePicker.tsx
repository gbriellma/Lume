import { useState } from 'react'
import { Search } from 'lucide-react'
import { Btn } from '../shared/controls'
import { passages } from '../../shared/passages.mjs'
export function PassagePicker({ a, draft, set }: any) {
  const [query, ask] = useState(''),
    [hits, show] = useState<any[]>([]),
    [ran, searched] = useState(false)
  const { t } = a
  const chosen = draft.excerpts
  const same = (x, y) => x.name === y.name && x.line === y.line && x.text === y.text
  function toggle(hit) {
    const next = chosen.some((x) => same(x, hit)) ? chosen.filter((x) => !same(x, hit)) : [...chosen, hit]
    set({ ...draft, excerpts: next })
  }
  return (
    <details className="modelDetails passagePicker">
      <summary>
        {t('Buscar trechos no projeto', 'Find project excerpts')} · {chosen.length}
      </summary>
      <small>
        {t(
          'Busca local por palavras. Os trechos marcados serão anexados à próxima mensagem só para consulta. Para enviar apenas trechos, selecione “Sem arquivos”.',
          'Local keyword search. Checked excerpts will be attached to the next message as read-only. Choose “No files” to send only excerpts.',
        )}
      </small>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault()
          show(passages(a.texts, query))
          searched(true)
        }}
      >
        <input
          placeholder={t('Termos, conceitos ou variáveis', 'Terms, concepts or variables')}
          value={query}
          onChange={(e) => ask(e.target.value)}
        />
        <Btn icon={Search} className="border">
          {t('Buscar', 'Search')}
        </Btn>
      </form>
      <div className="passageResults">
        {[...chosen, ...hits.filter((x) => !chosen.some((y) => same(x, y)))].map((hit, i) => (
          <label key={i} className="row">
            <input type="checkbox" checked={chosen.some((x) => same(x, hit))} onChange={() => toggle(hit)} />
            <span className="grow">
              <b>
                {hit.name} · L{hit.line}
              </b>
              <small>{hit.text}</small>
            </span>
          </label>
        ))}
      </div>
      {ran && !hits.length && <small>{t('Nenhum resultado', 'No results')}</small>}
    </details>
  )
}
