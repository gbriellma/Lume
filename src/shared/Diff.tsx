import { diffWordsWithSpace } from 'diff'
export function Diff({ before, after }: { before: string; after: string }) {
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
