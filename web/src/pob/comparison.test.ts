import { expect, it } from 'vitest'
import { compareLines, uniqueLines, compareSnapshots } from './comparison'
import type { BrowserInspectResult } from './browserPob'

it('classifies only unambiguous increases and decreases and highlights mixed changes', () => {
  expect(compareLines(['+50 to maximum Life'], ['+70 to maximum Life']).status).toBe('BUFFED')
  expect(compareLines(['+50 to maximum Life'], ['+40 to maximum Life']).status).toBe('NERFED')
  expect(compareLines(['Mana Cost: 12'], ['Mana Cost: 10']).status).toBe('BUFFED')
  expect(compareLines(['+50 to maximum Life', 'A'], ['+70 to maximum Life', 'B']).status).toBe('CHANGED')
  expect(compareLines(['A', 'B'], ['B', 'A']).status).toBe('UNCHANGED')
  expect(compareLines(undefined, ['A']).status).toBe('UNKNOWN')
  expect(compareLines(['A'], undefined).status).toBe('UNKNOWN')
})

it('selects the active variant for each release and excludes metadata', () => {
  const block = 'Example\nBoots\nVariant: Pre 3.28.0\nVariant: Current\nImplicits: 1\n{variant:1}old\n{variant:2}current\ncommon'
  expect(uniqueLines(block)).toEqual(['current', 'common'])
  expect(uniqueLines('Example\nBoots\nVariant: A\nVariant: B\n{variant:1}one')).toBeUndefined()
})

it('preserves the actual item roll and compares version definitions at the same gem level', () => {
  const result = (life: number, level: number) => ({
    equipment: [{ slot: 'Helmet', name: 'Example', rarity: 'UNIQUE', modifiers: ['+43 to maximum Life'], reference: ['+' + life + ' to maximum Life'] }],
    jewels: [],
    buildFacts: { skills: [{ effectId: 'Fireball', level, quality: 20, reference: ['example'], supports: [] }] },
  }) as unknown as BrowserInspectResult
  const original = result(50, 20)
  const { equipment, buildFacts } = compareSnapshots(original, result(60, 21))
  expect(equipment[0].modifiers).toEqual(['+43 to maximum Life'])
  expect(equipment[0].comparison?.status).toBe('BUFFED')
  expect(buildFacts.skills[0].comparison?.status).toBe('UNKNOWN')
  expect(original.equipment[0].comparison).toBeUndefined()
})
