import { afterEach, expect, it, vi } from 'vitest'
import { getGameEntry, getGameVersions, searchGameData } from './analysis'

afterEach(() => vi.unstubAllGlobals())

it('uses the catalog version and URL-encodes filters', async () => {
  const request = vi.fn().mockResolvedValueOnce(Response.json({ returnObject: ['3.29'] }))
    .mockResolvedValueOnce(Response.json({ returnObject: [{ id: 'SkillGemFireball' }] }))
  vi.stubGlobal('fetch', request)
  const [version] = await getGameVersions()
  const result = await searchGameData('화염구 &', { type: 'gems', version, limit: 3 })
  expect(request).toHaveBeenCalledWith('/api/game/versions')
  expect(request).toHaveBeenCalledWith('/api/search/gems?q=%ED%99%94%EC%97%BC%EA%B5%AC+%26&version=3.29&limit=3')
  expect(result[0].id).toBe('SkillGemFireball')
})

it('propagates missing catalog entries', async () => {
  const request = vi.fn().mockResolvedValue(Response.json({ message: 'missing' }, { status: 404 }))
  vi.stubGlobal('fetch', request)
  await expect(getGameEntry('items', 'missing', '3.29')).rejects.toThrow('missing')
  expect(request).toHaveBeenCalledWith('/api/game/items/missing?version=3.29')
})
