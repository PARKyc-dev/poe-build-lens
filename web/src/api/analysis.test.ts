import { afterEach, describe, expect, it, vi } from 'vitest'
import { analyzeBuild, getAiUsage, getDatabaseHealth } from './analysis'
import type { BrowserInspectResult } from '../pob/browserPob'

const inspectedFireball: BrowserInspectResult = {
  specs: [],
  skillSets: [],
  itemSets: [],
  activeSpec: 0,
  activeSkillSet: 0,
  activeItemSet: 0,
  activeSkillName: 'Fireball',
  mainSkillFlags: { isSelfCast: true },
  buildFacts: { offence: [], skills: [], defence: [], buffs: [], mobility: [], passives: [], ascendancies: [], passiveTags: [], items: [], jewels: [], performance: {} },
  summary: { life: 4500, totalDps: 123456 },
  equipment: [],
  jewels: [],
  tree: { version: '3_29', nodes: [], links: [] },
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('analyzeBuild', () => {
  it('sends normalized browser PoB data to the analysis API', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      code: 'OK',
      message: 'Success',
      returnObject: {
        gameVersion: '3.29',
        summary: 'Fireball을 주력으로 사용하는 빌드입니다.',
        offence: [],
        defence: [],
        buffs: [],
        passives: [],
        passiveNodes: [],
        ascendancies: [],
        gear: [],
        performance: [],
        overrides: [],
        unverified: [],
        evidence: [],
      },
    }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    await analyzeBuild(inspectedFireball)

    expect(fetchMock).toHaveBeenCalledWith('/api/analyses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        gameVersion: '3.29',
        buildFacts: { offence: [], skills: [], defence: [], buffs: [], mobility: [], passives: [], ascendancies: [], passiveTags: [], items: [], jewels: [], performance: {} },
      }),
    })
  })
  it('sends the version of the converted tree for older builds', async () => {
    const request = vi.fn().mockResolvedValue(Response.json({ returnObject: {} }))
    vi.stubGlobal('fetch', request)
    await analyzeBuild({ ...inspectedFireball, tree: { ...inspectedFireball.tree, version: '2_6' } })
    expect(JSON.parse(request.mock.calls[0][1].body).gameVersion).toBe('2.6')
  })

  it('preserves skill mechanics and calculation assumptions in the request', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ code: 'OK', returnObject: {} })))
    vi.stubGlobal('fetch', fetchMock)
    const result = { ...inspectedFireball, sourceXml: '<PathOfBuilding />', buildFacts: {
      ...inspectedFireball.buildFacts,
      conditions: { buffLifetap: true, conditionStationary: 1 },
      skills: [{ name: 'Fire Trap', level: 20, quality: 0, qualityType: 'Default', enabled: true,
        effectId: 'FireTrap', reference: ['old'], comparison: { status: 'CHANGED' as const, before: ['old'], after: ['new'] },
        awakened: false, effects: ['Leaves burning ground'], supports: [] }],
    } }
    await analyzeBuild(result)
    const body = JSON.parse(fetchMock.mock.calls[0][1].body)
    expect(body.buildFacts.conditions).toEqual(result.buildFacts.conditions)
    expect(body.buildFacts.skills[0].effects).toEqual(['Leaves burning ground'])
    expect(body).not.toHaveProperty('sourceXml')
    for (const key of ['reference', 'comparison', 'effectId']) expect(body.buildFacts.skills[0]).not.toHaveProperty(key)
  })

  it('returns the daily AI limit message from the API', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      code: 'AI_DAILY_LIMIT_REACHED',
      message: '금일 AI 분석 리미트에 도달했습니다.',
    }), { status: 429 })))

    await expect(analyzeBuild(inspectedFireball)).rejects.toThrow('금일 AI 분석 리미트에 도달했습니다.')
  })

  it('reports a server or proxy problem when the analysis endpoint returns HTML', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<!DOCTYPE html><html><body>Server error</body></html>', {
      status: 502,
      headers: { 'Content-Type': 'text/html' },
    })))

    await expect(analyzeBuild(inspectedFireball)).rejects.toThrow('분석 API가 JSON이 아닌 응답을 반환했습니다. API 서버와 프록시 상태를 확인해 주세요. (HTTP 502)')
  })

  it('gets the actual AI usage and configured limit', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      code: 'OK', message: 'SUCCESS', returnObject: { used: 1, limit: 37 },
    }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(getAiUsage()).resolves.toEqual({ used: 1, limit: 37 })
    expect(fetchMock).toHaveBeenCalledWith('/api/ai-usage')
  })

})

describe('getDatabaseHealth', () => {
  it('reads the database status', async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({
      code: 'OK', message: 'SUCCESS', returnObject: { status: 'UP' },
    }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(getDatabaseHealth()).resolves.toEqual({ status: 'UP' })
    expect(fetchMock).toHaveBeenCalledWith('/api/health/db')
  })

  it('reports the database error on HTTP 503', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({
      code: 'DB_UNAVAILABLE', message: '데이터베이스에 연결할 수 없습니다.',
    }, { status: 503 })))

    await expect(getDatabaseHealth()).rejects.toThrow('데이터베이스에 연결할 수 없습니다.')
  })
})
