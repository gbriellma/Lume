import { useState } from 'react'
import { groupEnd } from './latexDocument'
import { Btn, Modal } from '../shared/controls'
import { Plus, Check } from 'lucide-react'
export function metadata(s: string) {
  const fields = []
  for (const m of s.matchAll(
    /^[ \t]*\\(title|author|date|affil|institute|affiliation|titulo|autor|instituicao|data|local|orientador|coorientador|tipotrabalho|preambulo)(?:\[[^\]]*\])?\s*\{/gm,
  )) {
    const i = m.index! + m[0].length,
      j = groupEnd(s, i - 1)
    if (j >= i) fields.push({ name: m[1], from: i, to: j, value: s.slice(i, j) })
  }
  return fields
}
export function MetaDialog({ a, head, save, close }: any) {
  const { t } = a
  const [s, set] = useState(head)
  const fields = metadata(s)
  const names = {
    titulo: t('Título', 'Title'),
    autor: t('Autor', 'Author'),
    data: t('Data', 'Date'),
    instituicao: t('Instituição', 'Institution'),
    local: t('Cidade', 'City'),
    orientador: t('Orientador', 'Advisor'),
    coorientador: t('Coorientador', 'Co-advisor'),
    tipotrabalho: t('Tipo de trabalho', 'Document type'),
    preambulo: t('Apresentação', 'Preamble'),
    title: t('Título', 'Title'),
    author: t('Autores', 'Authors'),
    date: t('Data', 'Date'),
    affil: t('Afiliação', 'Affiliation'),
    institute: t('Instituição', 'Institute'),
    affiliation: t('Afiliação', 'Affiliation'),
  }
  return (
    <Modal title={t('Dados do documento', 'Document details')} close={close}>
      <div className="stack">
        {fields.map((g, i) => (
          <label key={i}>
            {names[g.name]}
            <textarea
              rows={2}
              value={g.value}
              onChange={(e) => set(s.slice(0, g.from) + e.target.value + s.slice(g.to))}
            />
          </label>
        ))}
        <div className="row wrap">
          {(/abntex2|\\titulo\{/.test(head)
            ? ['titulo', 'autor', 'data', 'instituicao', 'orientador', 'coorientador', 'local']
            : ['title', 'author', 'date']
          )
            .filter((n) => !fields.some((f) => f.name === n))
            .map((n) => (
              <Btn
                icon={Plus}
                key={n}
                onClick={() => set(s.replace(/\\begin\s*\{document\}/, (m) => '\\' + n + '{}\n' + m))}
              >
                {names[n]}
              </Btn>
            ))}
        </div>
        <small>
          {t(
            'Use \\\\ no campo de autor para acrescentar a afiliação. A exibição depende do modelo e de \\maketitle.',
            'Use \\\\ in the author field for affiliations. Output depends on the template and \\maketitle.',
          )}
        </small>
        <Btn
          icon={Check}
          className="primary"
          onClick={() => {
            save(s)
            close()
          }}
        >
          {t('Aplicar', 'Apply')}
        </Btn>
      </div>
    </Modal>
  )
}
