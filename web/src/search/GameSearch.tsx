import { useEffect, useState } from 'react'
import { getGameVersions, searchGameData, type GameEntry } from '../api/analysis'

const labels = { items: '장비', gems: '젬', passives: '패시브', modifiers: '옵션' }

export function GameSearch() {
  const [versions, setVersions] = useState<string[]>([])
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<GameEntry[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    getGameVersions().then(setVersions).catch(() => setVersions([]))
  }, [])

  async function search(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!query.trim() || busy) return
    setBusy(true)
    setError('')
    setResults(null)
    try {
      setResults(await searchGameData(query.trim()))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '검색에 실패했습니다.')
    } finally {
      setBusy(false)
    }
  }

  return <section className="game-search" aria-label="게임 정보 검색">
    <form onSubmit={search}>
      <small>최신 게임 데이터{versions[0] && ' · ' + versions[0]}</small>
      <div className="query-row">
        <input type="search" aria-label="게임 정보 검색어" placeholder="이름 또는 ID로 검색" required maxLength={100}
          value={query} disabled={busy} onChange={event => {
            setQuery(event.target.value)
            setResults(null)
            setError('')
          }} />
        <button disabled={busy || !query.trim()}>{busy ? '검색 중…' : '검색'}</button>
      </div>
    </form>
    {error && <p role="alert">{error}</p>}
    <div aria-live="polite">
      {results?.length === 0 && <p>검색 결과가 없습니다.</p>}
      {results && results.length > 0 && <ul>
        {results.map(entry => <li key={entry.type + '/' + entry.id}>
          <strong>{entry.nameKo ? entry.nameKo + ' · ' : ''}{entry.nameEn}</strong>
          <small>{labels[entry.type]} · {entry.version}</small>
          {entry.description && <span>{entry.description}</span>}
        </li>)}
      </ul>}
    </div>
  </section>
}
