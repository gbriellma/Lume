export const api = async (task: string, body: any = {}, signal?: AbortSignal) => {
  const r = await fetch('/api/' + task, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Lume': '1' },
    body: JSON.stringify(body),
    signal,
  })
  const json = await r.json()
  if (!r.ok) throw Error(json.error || r.statusText)
  return json
}
export const url = (task: string, b: any) => '/api/' + task + '?' + new URLSearchParams(b)
