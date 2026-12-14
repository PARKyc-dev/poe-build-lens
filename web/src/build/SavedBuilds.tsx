import { useEffect, useState } from 'react'
import { treeLabel } from '../pob/treeVersions'
import { deleteSnapshot, listSnapshots, saveSnapshot, type Snapshot } from './snapshots'

export function SaveBuild({ result, analysis }: Pick<Snapshot, 'result' | 'analysis'>) {
  const [title, setTitle] = useState(result.activeSkillName ?? '')
  const [description, setDescription] = useState('')
  const [state, setState] = useState<'ready' | 'busy' | 'saved' | 'error'>('ready')
  async function save(event: React.FormEvent) {
    event.preventDefault()
    if (!title.trim() || state === 'busy') return
    setState('busy')
    try {
      await saveSnapshot({ id: crypto.randomUUID(), savedAt: Date.now(), title: title.trim(), description: description.trim(), result, analysis })
      setState('saved')
    } catch {
      setState('error')
    }
  }
  if (state === 'saved') return <div className="guide-box" role="status">저장 완료</div>
  return <details className="guide-box">
    <summary>빌드 저장</summary>
    <form onSubmit={save}>
      <small>PoB 원본과 분석 결과는 이 브라우저에만 저장됩니다. 사이트 데이터를 삭제하면 함께 지워집니다.</small>
      <label htmlFor="guide-title">빌드 이름</label>
      <input id="guide-title" value={title} onChange={event => setTitle(event.target.value)} required maxLength={120} />
      <label htmlFor="guide-description">빌드 설명</label>
      <textarea id="guide-description" value={description} onChange={event => setDescription(event.target.value)} maxLength={10000} />
      <button disabled={state === 'busy' || !title.trim()}>이 브라우저에 저장</button>
      {state === 'error' && <p role="alert">저장하지 못했습니다. 브라우저 저장 권한과 남은 공간을 확인해 주세요.</p>}
    </form>
  </details>
}

export function SavedBuilds({ onOpen }: { onOpen: (entry: Snapshot) => void }) {
  const [entries, setEntries] = useState<Snapshot[]>([])
  const [query, setQuery] = useState('')
  const [version, setVersion] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    listSnapshots().then(setEntries).catch(() => setError('저장한 빌드를 읽을 수 없습니다.'))
  }, [])
  async function remove(entry: Snapshot) {
    if (!window.confirm(`‘${entry.title}’ 빌드와 저장된 분석을 삭제할까요?`)) return
    try {
      await deleteSnapshot(entry.id)
      setEntries(previous => previous.filter(item => item.id !== entry.id))
    } catch {
      setError('저장한 빌드를 삭제할 수 없습니다.')
    }
  }
  const original = (entry: Snapshot) => entry.result.originalVersion ?? entry.result.tree.version
  const filtered = entries.filter(entry => (!version || original(entry) === version)
    && [entry.title, entry.description, entry.result.activeSkillName].some(value => value?.toLowerCase().includes(query.trim().toLowerCase())))
  return <section aria-label="저장한 빌드" className="snapshot-search">
    <div className="query-row">
      <input type="search" aria-label="빌드 검색어" placeholder="빌드 이름, 설명, 주력 스킬" value={query} onChange={e => setQuery(e.target.value)} />
      <select aria-label="빌드 원본 버전" value={version} onChange={e => setVersion(e.target.value)}>
        <option value="">전체 버전</option>
        {[...new Set(entries.map(original))].map(key => <option key={key} value={key}>{treeLabel(key)}</option>)}
      </select>
    </div>
    {error && <p role="alert">{error}</p>}
    {!filtered.length && !error && <p>{entries.length ? '일치하는 빌드가 없습니다.' : '빌드 분석 결과에서 이 브라우저에 저장한 빌드를 볼 수 있습니다.'}</p>}
    {filtered.map(entry => <article key={entry.id}>
      <button className="secondary-button" onClick={() => onOpen(entry)}>{entry.title}
        <small>{treeLabel(original(entry))} · {new Date(entry.savedAt).toLocaleDateString('ko-KR')} · {entry.description.slice(0, 90)}</small>
      </button>
      <button className="secondary-button" onClick={() => remove(entry)}>삭제</button>
    </article>)}
  </section>
}
