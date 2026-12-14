import type { BrowserInspectResult, Comparison } from '../pob/browserPob'
import { treeLabel } from '../pob/treeVersions'
import './VersionComparison.css'

const labels = { BUFFED: '상향', NERFED: '하향', CHANGED: '변경됨', UNKNOWN: '확인 불가', REMOVED: '삭제됨', UNCHANGED: '동일' }

export function ChangeBadge({ change }: { change?: Comparison }) {
  if (!change || change.status === 'UNCHANGED') return null
  return <b className={`change-badge change-${change.status}`}>{labels[change.status]}</b>
}

export function changeSections(change?: Comparison) {
  if (!change || change.status === 'UNCHANGED') return []
  if (change.status === 'UNKNOWN') return [{ label: '버전 비교', details: ['동일한 조건의 자료가 부족해 비교할 수 없습니다.'] }]
  return [
    { label: '당시 기본 옵션', details: change.before.filter(line => !change.after.includes(line)) },
    { label: '최신 기본 옵션', details: change.after.filter(line => !change.before.includes(line)) },
  ]
}

function Lines({ title, lines, other }: { title: string; lines: string[]; other: string[] }) {
  return <div><strong>{title}</strong>{lines.length ? lines.map((line, i) =>
    <p className={other.includes(line) ? '' : 'different'} key={i}>{line}</p>) : <p>자료 없음</p>}</div>
}

export function VersionComparison({ result }: { result: BrowserInspectResult }) {
  if (!result.originalVersion || !result.latestVersion || result.originalVersion === result.latestVersion) return null
  const original = treeLabel(result.originalVersion)
  const latest = treeLabel(result.latestVersion)
  const items = [...result.equipment, ...result.jewels]
  const gems = result.buildFacts.skills.filter(s => s.enabled)
    .flatMap(s => [s, ...s.supports.filter(g => g.enabled)])
  const rows = [
    ...items.map(item => ({ label: item.name, change: item.comparison })),
    ...gems.map(gem => ({ label: `${gem.name} · Lv. ${gem.level} · 퀄리티 ${gem.quality}%`, change: gem.comparison })),
  ]
  const changed = rows.filter(row => row.change && !['UNCHANGED', 'UNKNOWN'].includes(row.change.status))
  const unknown = rows.filter(row => !row.change || row.change.status === 'UNKNOWN').length
  return <section className="version-comparison" aria-label="버전 비교">
    <h2>원본 {original} → 최신 {latest}</h2>
    <p>변경 {changed.length}개 · 확인 불가 {unknown}개</p>
    <small>장비는 실제 착용 옵션을 유지하며 고유 아이템의 기본 옵션을 비교합니다. 젬은 같은 레벨과 퀄리티의 효과를 비교합니다. 빌드 계산은 현재 PoB 엔진 기준입니다.</small>
    {result.historyUnavailable && <p role="alert">일부 과거 자료를 받지 못했습니다. 빌드를 다시 열면 다운로드를 재시도합니다.</p>}
    {changed.map(({ label, change }, i) => change && <details key={i}>
      <summary>{label} <ChangeBadge change={change} /></summary>
      <div className="compare-columns">
        <Lines title={original} lines={change.before} other={change.after} />
        <Lines title={latest} lines={change.after} other={change.before} />
      </div>
    </details>)}
  </section>
}
