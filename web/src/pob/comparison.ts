import type { BrowserInspectResult, BuildFactSkill, BuildFactSupportGem, Comparison } from './browserPob'

export function compareLines(old?: string[], current?: string[]): Comparison {
  const before = old ?? []
  const after = current ?? []
  if (!before.length || !after.length) return { status: 'UNKNOWN', before, after }
  const added = [...after]
  const removed = before.filter(line => {
    const index = added.indexOf(line)
    if (index < 0) return true
    added.splice(index, 1)
    return false
  })
  if (!removed.length && !added.length) return { status: 'UNCHANGED', before, after }
  let status: Comparison['status'] = 'CHANGED'
  if (removed.length === 1 && added.length === 1) {
    const pattern = /^(?:\+(\d+) to maximum (?:Life|Mana|Energy Shield)|Mana Cost: (\d+)|(\d+)% more Damage)$/
    const a = removed[0].match(pattern)
    const b = added[0].match(pattern)
    if (a && b && a[0].replace(/\d+/, '#') === b[0].replace(/\d+/, '#')) {
      const delta = Number(b[1] ?? b[2] ?? b[3]) - Number(a[1] ?? a[2] ?? a[3])
      if (delta) status = (a[2] ? -delta : delta) > 0 ? 'BUFFED' : 'NERFED'
    }
  }
  return { status, before, after }
}

// Only compare standard unique definitions with one unambiguous current variant.
export function uniqueLines(block: string) {
  const lines = block.trim().split(/\r?\n/).slice(2)
  const variants = lines.filter(line => line.startsWith('Variant:'))
  const selected = variants.indexOf('Variant: Current') + 1
  if (variants.length && !selected) return undefined
  const mods: string[] = []
  for (const line of lines) {
    if (!line || /^(?:[A-Za-z ]+:|Requires Level|Limited to:)/.test(line)) continue
    const variant = /^\{variant:([\d,]+)\}/.exec(line)
    if (variant && !variant[1].split(',').includes(String(selected))) continue
    const text = line.slice(variant?.[0].length ?? 0).replace(/^\{tags:[^}]+\}/, '')
    if (text.startsWith('{')) return undefined
    mods.push(text)
  }
  return mods.length ? mods : undefined
}

type Gem = BuildFactSkill | BuildFactSupportGem
function sameGem(a: Gem, b: Gem) {
  return a.effectId && a.effectId === b.effectId && a.level === b.level &&
    a.quality === b.quality && a.qualityType === b.qualityType
}

export function compareSnapshots(saved: BrowserInspectResult, current: BrowserInspectResult) {
  const result = structuredClone(saved)
  result.latestVersion = current.latestVersion
  result.historyUnavailable = current.historyUnavailable
  const items = [...current.equipment, ...current.jewels]
  for (const item of [...result.equipment, ...result.jewels]) {
    const latest = items.find(other => other.name === item.name && other.baseName === item.baseName && other.rarity === item.rarity)
    if (latest?.comparison) item.reference ??= latest.reference
    item.comparison = compareLines(item.reference, latest?.comparison?.after ?? latest?.reference)
  }
  const gems = current.buildFacts.skills.flatMap(skill => [skill, ...skill.supports])
  for (const skill of result.buildFacts.skills) {
    for (const gem of [skill, ...skill.supports]) {
      const latest = gems.find(other => sameGem(gem, other))
      if (latest?.comparison) gem.reference ??= latest.reference
      gem.comparison = compareLines(gem.reference, latest?.comparison?.after ?? latest?.reference)
    }
  }
  return result
}
