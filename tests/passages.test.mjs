import test from 'node:test'
import assert from 'node:assert/strict'
import { passages } from '../shared/passages.mjs'
import { proposals } from '../server/suggestions.mjs'
test('Rank local sections, preserve source lines and exclude unrelated files', () => {
  const texts = {
    'work.tex': '% intro\n\n\\section{Energia}\nMedição da potência.\n\nOutra linha.\n',
    'readme.md': 'energia',
    'trace.json': 'ENERGIA POTENCIA',
  }
  const hits = passages(texts, 'energia potencia')
  assert.equal(hits.length, 2)
  assert.equal(hits[0].line, 3)
  assert.equal(hits[0].name, 'work.tex')
  const quote = 'Medição da potência.'
  const r = proposals(
    {
      answer: '',
      sources: [{ name: 'work.tex', page: 0, quote }],
      edits: [{ name: 'work.tex', before: quote, after: 'abc' }],
    },
    { files: {}, editable: [], excerpts: hits },
    'Example',
  )
  assert.equal(r.citations[0].line, 4)
  assert.equal(r.edits.length, 0)
  assert.equal(r.blocked.length, 1)
})
