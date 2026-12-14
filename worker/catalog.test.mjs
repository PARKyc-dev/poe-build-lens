import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { test } from 'node:test'

const root = new URL('../', import.meta.url)
const read = path => JSON.parse(readFileSync(new URL(path, root)))
const manifest = read('web/public/pob/manifest.json')
const version = manifest.latestTree.replace('_', '.')
const catalog = read('data/catalog/' + version + '/catalog.json')
const icons = read('data/catalog/icons.json')

test('catalog and browser projection match the pinned PoB archives', () => {
  assert.equal(catalog.version, version)
  assert.equal(catalog.pobCommit, manifest.pobCommit)
  const keys = new Set()
  for (const entry of catalog.entries) {
    const key = entry.type + '/' + entry.id
    assert.ok(!keys.has(key), key)
    keys.add(key)
    if (entry.type === 'items') assert.equal(icons.items[entry.baseName], entry.iconUrl)
    if (entry.type === 'gems') assert.equal(icons.gems[entry.metadataId], entry.iconUrl)
  }
  assert.ok(keys.has('passives/11455'))
  assert.ok(keys.has('modifiers/Strength1'))
  execFileSync(process.execPath, ['worker/catalog.mjs', '--check'], { cwd: root })
})

test('all existing image lookups are preserved', () => {
  for (const file of readdirSync(new URL('data/raw/assets/', root))) {
    const original = read('data/raw/assets/' + file)
    for (const [key, asset] of Object.entries(original)) {
      if (file === 'gems.json') assert.equal(icons.gems[key], asset)
      else if (asset.iconUrl) assert.equal(icons.items[key], asset.iconUrl)
    }
  }
})

test('historical trees contain only the passive data for that version', () => {
  for (const previous of ['3.27', '3.28']) {
    const snapshot = read('data/catalog/' + previous + '/catalog.json')
    assert.equal(snapshot.version, previous)
    assert.ok(snapshot.entries.length > 0)
    assert.ok(snapshot.entries.every(entry => entry.type === 'passives'))
    assert.equal(snapshot.entries.find(entry => entry.id === '11455').nameEn, 'Chaos Inoculation')
  }
})
