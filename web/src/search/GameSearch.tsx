import { useEffect, useState } from 'react'
import passiveOnly from '../../../data/catalog/passive-only.json'
import { getGameVersions, searchGameData, type GameEntry } from '../api/analysis'

const labels = { items: '장비', gems: '젬', passives: '패시브', modifiers: '옵션' }

export function GameSearch() {
  const [versions, setVersions] = useState<string[]>([])
  const [version, setVersion] = useState('')
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<GameEntry[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [unavailable, setUnavailable] = useState(false)

  useEffect(() => {
    getGameVersions().then(setVersions).catch(() => setUnavailable(true))
  }, [])

  async function search(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!query.trim() || busy) return
    setBusy(true)
    setError('')
    setResults(null)
    try {
      setResults(await searchGameData(query.trim(), { version: version || undefined }))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '검색에 실패했습니다.')
    } finally {
      setBusy(false)
    }
  }

  return <section className="game-search" aria-label="게임 정보 검색">
    <form onSubmit={search}>
      <div className="version-row">
        <label htmlFor="catalog-version">검색 버전</label>
        <select id="catalog-version" value={version} disabled={busy} onChange={event => {
          setVersion(event.target.value)
          setResults(null)
          setError('')
        }}>
          <option value="">기본 · 최신{versions[0] && ' ' + versions[0]}</option>
          {versions.map(value => <option key={value} value={value}>{value}</option>)}
        </select>
      </div>
      {unavailable && <small>버전 목록을 불러오지 못했습니다. 기본 버전으로 검색할 수 있습니다.</small>}
      {passiveOnly.includes(version || versions[0]) && <small>이 버전은 패시브 데이터만 제공합니다.</small>}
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
