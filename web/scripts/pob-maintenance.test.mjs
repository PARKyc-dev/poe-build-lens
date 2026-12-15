// @vitest-environment node
import { expect, it } from 'vitest'
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { cleanCache, latestTree, releaseTag } from './pob-maintenance.mjs'

it('takes the final standard tree from PoB and fails closed on unknown formats', () => {
  expect(latestTree('treeVersionList = { "3_9",\n "3_10_ruthless", "3_10" }')).toBe('3_10')
  expect(() => latestTree('treeVersionList = {}')).toThrow()
})

it('only accepts stable release tags', () => {
  expect(releaseTag('v2.69.1')).toBe('v2.69.1')
  for (const tag of ['main', '../v2.0.0', 'v2.1.2-beta', 'v2.1.2\nX=1']) expect(() => releaseTag(tag)).toThrow()
})

it('keeps the pinned checkout and unrelated files, pruning only stale PoB caches', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pob-test-'))
  try {
    const current = 'a'.repeat(40)
    const old = 'b'.repeat(40)
    for (const name of [current, old, 'notes', 'fixtures']) mkdirSync(join(dir, name))
    writeFileSync(join(dir, 'fixtures/manifest.json'), JSON.stringify({ pobCommit: old }))
    cleanCache(dir, current)
    cleanCache(dir, current)
    expect(readdirSync(dir).sort()).toEqual([current, 'notes'])
  } finally {
    rmSync(dir, { recursive: true })
  }
})
