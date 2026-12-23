import test from 'node:test'
import assert from 'node:assert/strict'
import { proposals } from '../server/suggestions.mjs'
const files = { 'a.tex': 'Before and after.', 'b.tex': 'Second idea.' }
const context = {
  files,
  editable: ['a.tex'],
  newFiles: ['parts/method.tex'],
  pages: [{ page: 2, file: 'study.pdf', text: 'The experimental values are illustrative.' }],
}
const suggestion = { name: 'a.tex', before: 'Before', after: 'First' }
test('Restrict proposals and evidence to selected sources', () => {
  const x = proposals(
    {
      answer: 'ok',
      edits: [
        suggestion,
        { ...suggestion, before: 'Before and' },
        { name: 'b.tex', before: 'idea', after: 'result' },
        { name: '../unsafe.tex', before: '', after: 'abc' },
        { name: 'parts/method.tex', before: '', after: 'Average 7.15' },
        { name: 'unlisted.tex', before: '', after: 'oops' },
      ],
      sources: [
        { name: 'study.pdf', page: 2, quote: 'values are illustrative' },
        { name: 'study.pdf', page: 3, quote: 'values are illustrative' },
        { name: 'study.pdf', page: 2, quote: 'values not present' },
        { name: 'a.tex', page: 0, quote: 'Before and after' },
      ],
    },
    context,
    'Example',
  )
  assert.equal(x.edits.length, 2)
  assert.equal(x.blocked.length, 4)
  assert.equal(x.edits[1].create, true)
  assert.deepEqual(x.edits[1].numbers, ['7.15'])
  assert.equal(x.citations.length, 2)
  assert.equal(x.citations[1].line, 1)
})
test('Plan and consultation never contain executable proposals', () => {
  for (const mode of ['plan', 'consult'])
    assert.equal(
      proposals({ answer: '', edits: [suggestion] }, { ...context, mode }, 'Example').edits.length,
      0,
    )
})
