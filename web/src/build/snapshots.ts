import type { BuildAnalysisResult } from '../api/analysis'
import { inspectBuildInBrowser, type BrowserInspectResult } from '../pob/browserPob'
import { compareSnapshots } from '../pob/comparison'
import type { Manifest } from '../pob/treeAssets'

export type Snapshot = {
  id: string
  title: string
  description: string
  savedAt: number
  result: BrowserInspectResult
  analysis: BuildAnalysisResult
}

function transaction<T>(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('poe-lens', 1)
    open.onupgradeneeded = () => open.result.createObjectStore('snapshots', { keyPath: 'id' })
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const db = open.result
      try {
        const tx = db.transaction('snapshots', mode)
        const request = operation(tx.objectStore('snapshots'))
        tx.oncomplete = () => resolve(request.result)
        tx.onabort = () => reject(tx.error)
      } catch (error) {
        reject(error)
      } finally {
        db.close()
      }
    }
  })
}

export function saveSnapshot(snapshot: Snapshot) {
  return transaction('readwrite', store => store.add(snapshot))
}

export function deleteSnapshot(id: string) {
  return transaction('readwrite', store => store.delete(id))
}

export async function listSnapshots(): Promise<Snapshot[]> {
  const entries = await transaction<Snapshot[]>('readonly', store => store.getAll())
  return entries.sort((a, b) => b.savedAt - a.savedAt)
}

export async function refreshSnapshot({ result }: Snapshot) {
  const response = await fetch('/pob/manifest.json', { cache: 'no-cache' })
  if (!response.ok) throw new Error('버전 정보 없음')
  const manifest: Manifest = await response.json()
  if (!result.historyUnavailable && result.dataCommit === manifest.pobCommit) return result
  if (!result.sourceXml) throw new Error('원본 데이터 없음')
  const current = await inspectBuildInBrowser(result.sourceXml, result.tree.version)
  if (current.dataCommit !== manifest.pobCommit) throw new Error('새 엔진 로드 필요')
  return compareSnapshots(result, current)
}
