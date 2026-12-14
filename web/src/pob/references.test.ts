import { expect, it, vi } from 'vitest'
import type { BrowserInspectResult } from './browserPob'
import { compareSnapshots } from './comparison'
import { referenceReader } from './references'
import { cachedAsset } from './treeAssets'

vi.mock('./treeAssets', () => ({ cachedAsset: vi.fn() }))
const bytes = (value: string) => new TextEncoder().encode(value)
const shield = (life: number) => bytes('[[\nExample\nShield\n+' + life + ' to maximum Life\n]]')
const skill = (effect: string) => bytes('skills["Fireball"] = {\n' + effect + '\n}')
const describe = vi.fn((block: string) => JSON.stringify([block.split('\n')[1]]))
const read = referenceReader({
  'Data/Uniques/shield.lua': shield(70),
  'Data/Skills/act_int.lua': skill('new'),
}, describe)
function build(originalVersion: string) {
  const gem = { effectId: 'Fireball', level: 15, quality: 8, metadataId: 'gem', qualityType: 'Default', supports: [] }
  return {
    originalVersion, tree: { version: '3_29' },
    equipment: [{ name: 'Example', baseName: 'Shield', rarity: 'UNIQUE', modifiers: ['+44 to maximum Life'] }],
    jewels: [], buildFacts: { skills: [gem, { ...gem }] },
  } as unknown as BrowserInspectResult
}

it('uses the original patch even after conversion and fetches each historical file once', async () => {
  vi.mocked(cachedAsset).mockImplementation(async file => file.url.endsWith('shield.lua') ? shield(50) : skill('old'))
  const result = build('3_28')
  await read(result, '3_29')
  expect(cachedAsset).toHaveBeenCalledTimes(2)
  expect(describe).toHaveBeenCalledWith(expect.stringContaining('old'), 15, 8)
  expect(result.equipment[0].modifiers).toEqual(['+44 to maximum Life'])
  expect(result.equipment[0].comparison?.status).toBe('BUFFED')
  expect(result.buildFacts.skills[1].comparison).toEqual({ status: 'CHANGED', before: ['old'], after: ['new'] })
})

it('never downloads for the latest or unsupported patches and never substitutes current values', async () => {
  vi.mocked(cachedAsset).mockClear()
  const current = build('3_29')
  await read(current, '3_29')
  expect(current.equipment[0].comparison).toBeUndefined()
  expect(current.buildFacts.skills[0].reference).toEqual(['new'])
  const old = build('3_13')
  await read(old, '3_29')
  expect(old.equipment[0].comparison?.status).toBe('UNKNOWN')
  expect(old.buildFacts.skills[0].reference).toBeUndefined()
  expect(cachedAsset).not.toHaveBeenCalled()
})

it('allows a saved build to retry unavailable files without losing its original roll', async () => {
  vi.mocked(cachedAsset).mockRejectedValue(new Error('offline'))
  const result = build('3_28')
  await read(result, '3_29')
  expect(result.equipment[0].comparison?.status).toBe('UNKNOWN')
  expect(result.historyUnavailable).toBe(true)
  vi.mocked(cachedAsset).mockImplementation(async file => file.url.endsWith('shield.lua') ? shield(50) : skill('old'))
  const refreshed = build('3_28')
  await read(refreshed, '3_29')
  const recovered = compareSnapshots(result, refreshed)
  expect(recovered.equipment[0].comparison?.status).toBe('BUFFED')
  expect(recovered.equipment[0].modifiers).toEqual(['+44 to maximum Life'])
  expect(recovered.buildFacts.skills[0].reference).toEqual(['old'])
})
