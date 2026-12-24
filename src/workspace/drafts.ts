type Draft = { p: string; name: string; text: string; version: string | null; time: number }
let db: Promise<IDBDatabase>
function openDb() {
  return (db ??= new Promise((ok, fail) => {
    const req = indexedDB.open('lume-local', 1)
    req.onupgradeneeded = () => {
      const s = req.result.createObjectStore('drafts', { keyPath: ['p', 'name'] })
      s.createIndex('project', 'p')
    }
    req.onsuccess = () => ok(req.result)
    req.onerror = () => fail(req.error)
  }))
}
async function transaction<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>) {
  const d = await openDb()
  return new Promise<T>((ok, fail) => {
    const tx = d.transaction('drafts', mode)
    const req = fn(tx.objectStore('drafts'))
    tx.oncomplete = () => ok(req.result)
    tx.onerror = () => fail(tx.error)
  })
}
export const backup = (p, name, text, version) =>
  transaction('readwrite', (s) => s.put({ p, name, text, version, time: Date.now() })).catch(() => {})
export const discard = (p, name) => transaction('readwrite', (s) => s.delete([p, name])).catch(() => {})
export const drafts = (p): Promise<Draft[]> =>
  transaction<Draft[]>('readonly', (s) => s.index('project').getAll(p)).catch(() => [])
