// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { fetchVerified, loadTrees, type TreeManifest } from './treeAssets'

const source = 'return {}'
const file = { url: 'https://example.com/tree.lua', byteSize: source.length, sha256: createHash('sha256').update(source).digest('hex') }
const manifest: TreeManifest = { latestTree: '3_29', trees: {
  '3_29': [], '3_13': [{ ...file, path: 'TreeData/3_13/tree.lua' }],
} }
afterEach(() => vi.unstubAllGlobals())

it('keeps only the latest tree in core and pins historical source files', async () => {
  const data: TreeManifest = JSON.parse(await readFile('public/pob/manifest.json', 'utf8'))
  expect(data.trees[data.latestTree]).toEqual([])
  expect(data.trees['3_13'][0].url).toMatch(/^https:\/\/raw.githubusercontent.com\/PathOfBuildingCommunity\/PathOfBuilding\/[a-f0-9]{40}\/src\/TreeData\/3_13\/tree.lua$/)
})

it('skips the bundled tree, downloads only requested versions and reuses verified cache', async () => {
  const fetch = vi.fn(async () => new Response(source))
  const store = new Map<string, Response>()
  vi.stubGlobal('fetch', fetch)
  vi.stubGlobal('caches', { open: async () => ({
    match: async (key: string) => store.get(key)?.clone(),
    put: async (key: string, response: Response) => store.set(key, response),
    delete: async (key: string) => store.delete(key),
  }) })
  const mount = vi.fn()
  await loadTrees(manifest, ['3_29'], mount)
  expect(fetch).not.toHaveBeenCalled()
  await loadTrees(manifest, ['3_13', '3_13', '3_29'], mount)
  await loadTrees(manifest, ['3_13'], mount)
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(mount).toHaveBeenCalledWith('TreeData/3_13/tree.lua', new TextEncoder().encode(source))
  store.set(file.url, new Response('bad bytes'))
  await loadTrees(manifest, ['3_13'], mount)
  expect(fetch).toHaveBeenCalledTimes(2)
  await expect(loadTrees(manifest, ['unknown'], mount)).rejects.toThrow('지원하지 않습니다')
})

it('rejects corrupt data, handles a failed download and can retry', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response('bad bytes'))
    .mockResolvedValueOnce(new Response('', { status: 503 })).mockResolvedValueOnce(new Response(source)))
  await expect(fetchVerified(file)).rejects.toThrow('무결성')
  await expect(fetchVerified(file)).rejects.toThrow('503')
  expect(await fetchVerified(file)).toEqual(new TextEncoder().encode(source))
})
