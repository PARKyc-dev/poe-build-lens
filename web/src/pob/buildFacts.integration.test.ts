// @vitest-environment node

import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { unzipSync, unzlibSync, strFromU8 } from 'fflate'
import { LuaFactory } from 'wasmoon'

const webRoot = process.cwd()
const assets = process.env.POB_STAGE ? `${process.env.POB_STAGE}/web/public/pob` : `${webRoot}/public/pob`
const { latestTree } = JSON.parse(await readFile(`${assets}/manifest.json`, 'utf8'))

async function mountArchive(factory: LuaFactory, path: string) {
  const archive = unzipSync(await readFile(path))
  await Promise.all(Object.entries(archive).map(([path, content]) => factory.mountFile(path, content)))
}

async function inspectFixture(name: string, transform?: (xml: string) => string, target?: string) {
  const factory = new LuaFactory(`${webRoot}/node_modules/wasmoon/dist/glue.wasm`)
  await mountArchive(factory, `${assets}/core.zip`)
  const fixture = unzipSync(await readFile(`${webRoot}/pob/fixtures/3_13.zip`))
  await factory.mountFile('TreeData/3_13/tree.lua', fixture['TreeData/3_13/tree.lua'])
  await factory.mountFile('bridge.lua', await readFile(`${webRoot}/src/pob/bridge.lua`))
  const runtime = await factory.createEngine({ functionTimeout: 20_000 })
  await runtime.doFile('bridge.lua')
  const inspectBuild = runtime.global.get('inspectBuild') as (xml: string, spec?: number, version?: string) => Promise<string>
  const source = strFromU8(fixture[`${name}.xml`])
  const xml = transform ? transform(source) : source
  try {
    return JSON.parse(await inspectBuild(xml, undefined, target))
  } finally {
    runtime.global.close()
  }
}

describe('PoB BuildFacts bridge', () => {
  it('provides RF mechanics, effective supports and operation conditions from the supplied build', async () => {
    const factory = new LuaFactory(`${webRoot}/node_modules/wasmoon/dist/glue.wasm`)
    await mountArchive(factory, `${assets}/core.zip`)
    await mountArchive(factory, 'pob/fixtures/3_29.zip')
    await factory.mountFile('bridge.lua', await readFile(`${webRoot}/src/pob/bridge.lua`))
    const runtime = await factory.createEngine({ functionTimeout: 20_000 })
    try {
      await runtime.doFile('bridge.lua')
      const code = (await readFile(`${webRoot}/../data/pob/예시 pob.txt`, 'utf8')).trim()
      const xml = strFromU8(unzlibSync(Buffer.from(code, 'base64url')))
      const inspectBuild = runtime.global.get('inspectBuild') as (xml: string) => Promise<string>
      const result = JSON.parse(await inspectBuild(xml))
      const facts = result.buildFacts
      expect(facts.offence[0]).toMatchObject({ name: 'Righteous Fire', role: 'primary' })
      expect(facts.offence[1]).toMatchObject({ name: 'Fire Trap', role: 'secondary' })
      const rf = facts.skills.find((skill: { name: string }) => skill.name === 'Righteous Fire')
      const trap = facts.skills.find((skill: { name: string }) => skill.name === 'Fire Trap')
      expect(rf.effects.join(' ')).toMatch(/burns you and nearby enemies/)
      expect(trap.effects.join(' ')).toMatch(/burning ground/)
      expect(rf.supports).toEqual(expect.arrayContaining([
        expect.objectContaining({ name: 'Lifetap', effects: expect.arrayContaining([expect.stringMatching(/more Damage.*Lifetap/s)]) }),
      ]))
      expect(facts.skills).toEqual(expect.arrayContaining([
        expect.objectContaining({ name: 'Shield Charge', supports: expect.arrayContaining([expect.objectContaining({ name: 'Lifetap', level: 1 })]) }),
      ]))
      expect(facts.conditions).toMatchObject({ buffLifetap: true, conditionStationary: 1 })
      expect(facts.items).toEqual(expect.arrayContaining([
        expect.objectContaining({ name: 'Golem Mitts', modifiers: expect.arrayContaining([expect.stringContaining('Ignites you inflict spread')]) }),
      ]))
    } finally {
      runtime.global.close()
    }
  }, 60_000)

  it('converts the active tree with PoB before calculating the build', async () => {
    const result = await inspectFixture('OccVortex', undefined, latestTree)
    expect(result.originalVersion).toBe('3_13')
    expect(result.tree.version).toBe(latestTree)
    expect(result.tree.nodes.length).toBeGreaterThan(0)
    expect(result.buildFacts.skills.length).toBeGreaterThan(0)
  }, 60_000)

  it('returns top DPS attacks and allocated passive effects', async () => {
    const result = await inspectFixture('OccVortex')

    expect(result.buildFacts.offence).toEqual(expect.arrayContaining([
      expect.objectContaining({ name: 'Vortex', role: 'primary' }),
      expect.objectContaining({ name: 'Cold Snap', role: 'secondary' }),
    ]))
    expect(result.buildFacts.offence).not.toEqual(expect.arrayContaining([
      expect.objectContaining({ name: 'Shield Charge' }),
      expect.objectContaining({ name: 'Flame Dash' }),
    ]))
    expect(result.buildFacts.mobility).toEqual(expect.arrayContaining([
      { name: 'Shield Charge' },
      { name: 'Flame Dash' },
    ]))
    expect(result.buildFacts.passives).toEqual(expect.arrayContaining([
      expect.objectContaining({ name: expect.any(String), kind: expect.stringMatching(/notable|keystone|mastery/), effects: expect.arrayContaining([expect.any(String)]), tags: expect.any(Array) }),
      expect.objectContaining({ name: 'Growth and Decay', tags: expect.arrayContaining(['life-regeneration']) }),
    ]))
    expect(result.buildFacts.passives.every((passive: { effects: unknown }) => Array.isArray(passive.effects))).toBe(true)
    expect(result.buildFacts.passives.length).toBeLessThan(result.tree.nodes.length)
    expect(result.buildFacts.passiveTags).toEqual(expect.arrayContaining(['life-regeneration']))
    expect(result.buildFacts.passiveTags).toEqual(expect.arrayContaining([
      'life', 'energy-shield', 'armour', 'life-regeneration',
    ]))

    expect(result.buildFacts.offence[0]).toMatchObject({ name: 'Vortex', delivery: 'self-cast' })
    expect(result.skillTooltips).toEqual(expect.arrayContaining([
      expect.objectContaining({ name: 'Vortex', details: expect.arrayContaining([expect.any(String)]) }),
      expect.objectContaining({ name: 'Clarity', details: expect.arrayContaining([expect.any(String)]) }),
    ]))
    expect(result.buildFacts.defence).toEqual(expect.arrayContaining([
      { kind: 'life', value: expect.any(Number) },
      { kind: 'fire-resistance', value: expect.any(Number) },
    ]))
    expect(result.buildFacts.defence).not.toContainEqual(expect.objectContaining({ value: 0 }))
    expect(result.buildFacts.buffs).toEqual(expect.arrayContaining([
      expect.objectContaining({ name: 'Clarity', kind: 'aura', appliesTo: 'player' }),
    ]))
    expect(result.equipment).toEqual(expect.arrayContaining([
      expect.objectContaining({ slot: 'Flask 1' }),
    ]))
    expect(result.jewels).toEqual(expect.arrayContaining([
      expect.objectContaining({ socket: '36634', name: 'Cataclysm Stone', baseName: 'Cobalt Jewel', kind: 'jewel' }),
    ]))
    expect(result.buildFacts.items).toEqual(expect.arrayContaining([
      expect.objectContaining({ slot: 'Weapon 2', name: expect.any(String), modifiers: expect.any(Array), tags: expect.arrayContaining(['cold-resistance']) }),
    ]))
    expect(result.buildFacts.items.some((item: { modifiers: string[] }) => item.modifiers.length > 4)).toBe(true)
    expect(result.buildFacts.performance).toMatchObject({ life: expect.any(Number), totalDps: expect.any(Number) })
  }, 30_000)

  it('extracts marks applied to enemies', async () => {
    const result = await inspectFixture('Dual Wield Cospris CoC')

    expect(result.buildFacts.skills).toEqual(expect.arrayContaining([
      expect.objectContaining({ name: "Assassin's Mark" }),
    ]))
    expect(result.buildFacts.buffs).toEqual(expect.arrayContaining([
      expect.objectContaining({ name: "Assassin's Mark", kind: 'mark', appliesTo: 'enemy' }),
    ]))
  }, 30_000)

  it('extracts generic operation facts while excluding basic defensive stats', async () => {
    const result = await inspectFixture('Mirage Archer Toxic Rain')

    expect(result.buildFacts.operationFacts).toEqual(expect.arrayContaining([
      expect.objectContaining({ action: 'gain', subject: 'frenzy-charge', sourceType: 'item' }),
    ]))
    expect(result.buildFacts.operationFacts).not.toEqual(expect.arrayContaining([
      expect.objectContaining({ subject: 'life' }),
      expect.objectContaining({ subject: 'armour' }),
      expect.objectContaining({ subject: 'fire-resistance' }),
      expect.objectContaining({ subject: 'movement-speed' }),
    ]))
  }, 30_000)

  it('keeps the selected skill first and uses DPS for the remaining attack', async () => {
    const result = await inspectFixture('OccVortex')
    const attacks = result.buildFacts.offence

    expect(attacks).toHaveLength(2)
    expect(attacks[0]).toMatchObject({ role: 'primary', combinedDps: expect.any(Number) })
    expect(attacks[1]).toMatchObject({ role: 'secondary', combinedDps: expect.any(Number) })
    expect(attacks[0].name).toBe(result.activeSkillName)
  }, 30_000)

  it('uses an offensive skill when the selected socket group contains only utility skills', async () => {
    const result = await inspectFixture('OccVortex', (xml) => xml.replace('mainSocketGroup="5"', 'mainSocketGroup="1"'))

    expect(result.specs).toEqual(expect.any(Array))
    expect(result.skillSets).toEqual(expect.any(Array))
    expect(result.itemSets).toEqual(expect.any(Array))
    expect(result.activeSkillName).toBe('Vortex')
    expect(result.buildFacts.offence[0]).toMatchObject({ name: 'Vortex', role: 'primary' })
  }, 30_000)

  it('treats Flicker Strike as an attack instead of a movement skill', async () => {
    const result = await inspectFixture('Generals Perforate Zerker', (xml) => xml
      .replace('slot="Body Armour" mainActiveSkill="2"', 'slot="Body Armour" mainActiveSkill="7"')
      .replace(
        'skillId="BloodSpears" qualityId="Alternate3" skillPart="1" gemId="Metadata/Items/Gems/SkillGemPerforate" quality="14" enabled="true" count="1" nameSpec="Perforate"',
        'skillId="FlickerStrike" qualityId="Default" gemId="Metadata/Items/Gems/SkillGemFlickerStrike" quality="14" enabled="true" count="1" nameSpec="Flicker Strike"',
      ))

    expect(result.activeSkillName).toBe('Flicker Strike')
    expect(result.mainSkillFlags).toMatchObject({ isAttack: true })
    expect(result.buildFacts.offence).toEqual(expect.arrayContaining([
      expect.objectContaining({ name: 'Flicker Strike' }),
    ]))
    expect(result.buildFacts.mobility).not.toEqual(expect.arrayContaining([
      { name: 'Flicker Strike' },
    ]))
  }, 30_000)

  it('calculates every equipped flask as active', async () => {
    const activeFlasks = await inspectFixture('OccVortex')
    const inactiveFlasks = await inspectFixture('OccVortex', (xml) => xml.replaceAll('<Slot active="true" name="Flask', '<Slot active="false" name="Flask'))

    expect(inactiveFlasks.buildFacts.defence).toEqual(activeFlasks.buildFacts.defence)
    expect(inactiveFlasks.summary.armour).toBe(activeFlasks.summary.armour)
  }, 60_000)

  it('returns each skill support gem and allocated ascendancy node details', async () => {
    const result = await inspectFixture('OccVortex')

    expect(result.buildFacts.skills).toEqual(expect.arrayContaining([
      expect.objectContaining({
        name: 'Vortex',
        supports: expect.arrayContaining([
          expect.objectContaining({ name: 'Hypothermia', level: 20, quality: 20, qualityType: 'Default', enabled: true, awakened: false, effects: expect.arrayContaining([expect.stringMatching(/more.*Damage/i)]) }),
          expect.objectContaining({ name: 'Controlled Destruction', level: 20, quality: 30, qualityType: 'Default', enabled: true, awakened: false }),
          expect.objectContaining({ name: 'Swift Affliction', level: 20, quality: 10, qualityType: 'Default', enabled: true, awakened: false }),
          expect.objectContaining({ name: 'Efficacy', level: 20, quality: 30, qualityType: 'Default', enabled: true, awakened: false }),
          expect.objectContaining({ name: 'Concentrated Effect', level: 21, quality: 10, qualityType: 'Default', enabled: true, awakened: false }),
        ]),
      }),
    ]))
    expect(result.buildFacts.ascendancies).toEqual(expect.arrayContaining([
      expect.objectContaining({
        ascendancyName: 'Occultist',
        name: 'Void Beacon',
        effects: expect.arrayContaining(['Nearby Enemies have -20% to Cold Resistance']),
        tags: expect.any(Array),
      }),
    ]))
    expect(result.buildFacts.ascendancies).toHaveLength(4)
  }, 30_000)

  it('returns installed cluster jewels from the active passive tree', async () => {
    const result = await inspectFixture('Generals Perforate Zerker')

    expect(result.jewels).toEqual(expect.arrayContaining([
      expect.objectContaining({ socket: '49080', name: 'Glyph Star', baseName: 'Medium Cluster Jewel', kind: 'cluster' }),
    ]))
    expect(result.buildFacts.jewels).toEqual(expect.arrayContaining([
      expect.objectContaining({ socket: '49080', name: 'Glyph Star', kind: 'cluster', modifiers: expect.any(Array), tags: expect.any(Array) }),
    ]))
  }, 30_000)

  it('preserves a support gem quality type from the PoB export', async () => {
    const result = await inspectFixture('OccVortex', (xml) => xml.replace(
      'gemId="Metadata/Items/Gems/SupportGemDamageAgainstChilled" skillId="SupportDamageAgainstChilled" enableGlobal1="true" qualityId="Default"',
      'gemId="Metadata/Items/Gems/SupportGemDamageAgainstChilled" skillId="SupportDamageAgainstChilled" enableGlobal1="true" qualityId="Anomalous"',
    ))

    const vortex = result.buildFacts.skills.find((skill: { name: string }) => skill.name === 'Vortex')
    expect(vortex.supports).toEqual(expect.arrayContaining([
      expect.objectContaining({ name: 'Hypothermia', qualityType: 'Anomalous' }),
    ]))
  }, 30_000)
})
