import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// Read the same pinned PoB archives with the browser engine's dependencies.
const require = createRequire(new URL('../web/package.json', import.meta.url))
const { unzipSync, strFromU8 } = require('fflate')
const { LuaFactory } = require('wasmoon')
const root = fileURLToPath(new URL('../', import.meta.url))
const read = path => readFileSync(resolve(root, path))
const json = path => JSON.parse(read(path))
const output = process.env.POB_STAGE ?? root
const manifest = json(resolve(output, 'web/public/pob/manifest.json'))
const tree = manifest.latestTree
const version = tree.replace('_', '.')
const aliases = json('data/raw/aliases-ko.json')
const entries = []
const ids = new Set()
const icons = { items: {}, gems: {} }

function archive(asset) {
  const bytes = read(resolve(output, 'web/public' + asset.url))
  if (createHash('sha256').update(bytes).digest('hex') !== asset.sha256) {
    throw new Error('PoB checksum mismatch: ' + asset.url)
  }
  return unzipSync(bytes)
}

function add(type, id, nameEn, category, fields = {}) {
  const key = type + '/' + id
  if (!id || id.includes('/') || !nameEn || ids.has(key)) throw new Error('Invalid catalog entry: ' + key)
  ids.add(key)
  entries.push({ type, id, nameEn, category, source: 'pob', ...fields, nameKo: aliases[key] ?? fields.nameKo ?? null })
}

const assets = 'data/raw/assets/'
for (const file of readdirSync(resolve(root, assets)).sort()) {
  if (!file.endsWith('.json') || file === 'gems.json') continue
  for (const [key, item] of Object.entries(json(assets + file))) {
    const { nameEn, nameKo, metadataId, iconUrl, source } = item
    add('items', metadataId.split('/').at(-1), nameEn, file.slice(0, -5), {
      metadataId, iconUrl, source, nameKo, baseName: key,
    })
    if (iconUrl) icons.items[key] ??= iconUrl
  }
}

const core = archive(manifest.core)
const lua = await new LuaFactory().createEngine()
try {
  // Only load the three data tables, never the PoB application or user builds.
  async function project(bytes, expression) {
    const table = strFromU8(bytes)
    return lua.doString('local data = (function()\n' + table + '\nend)()\n' + expression)
  }

  const gems = await project(core['Data/Gems.lua'], `
    local out = {}
    for id, gem in pairs(data) do
      out[id] = { name = gem.name, tags = gem.tagString, gameId = gem.gameId, support = gem.tags and gem.tags.support }
    end
    return out`)
  icons.gems = json(assets + 'gems.json')
  for (const metadataId of Object.keys(gems).sort()) {
    const id = metadataId.split('/').at(-1)
    const gem = gems[metadataId]
    const icon = icons.gems[metadataId] ?? icons.gems[gem.gameId]
    if (icon) icons.gems[metadataId] = icon
    add('gems', id, gem.name, gem.support || id.startsWith('Support') ? 'support' : 'active', {
      metadataId, iconUrl: icon, description: gem.tags,
      source: icon ? 'pob + repoe' : 'pob',
    })
  }

  const nodes = await project(core['TreeData/' + tree + '/tree.lua'], `
    local out = {}
    for _, node in pairs(data.nodes) do
      if node.skill and node.name and node.name ~= "" then
        local category = node.isKeystone and "keystone" or node.isNotable and "notable"
          or node.isMastery and "mastery" or "normal"
        out[tostring(node.skill)] = { name = node.name, category = category, stats = table.concat(node.stats or {}, "\\n") }
      end
    end
    return out`)
  for (const [id, node] of Object.entries(nodes)) {
    add('passives', id, node.name, node.category, { description: node.stats })
  }

  const mods = await project(core['Data/ModExplicit.lua'], `
    local out = {}
    for id, mod in pairs(data) do
      out[id] = { name = mod.affix, category = mod.type, stats = table.concat(mod, "\\n") }
    end
    return out`)
  for (const id of Object.keys(mods).sort()) {
    const mod = mods[id]
    add('modifiers', id, mod.name || id, mod.category.toLowerCase(), { description: mod.stats })
  }
} finally {
  lua.global.close()
}

for (const key of Object.keys(aliases)) {
  if (!ids.has(key)) throw new Error('Unknown alias: ' + key)
}

const dir = resolve(output, 'data/catalog')
function publish(file, contents) {
  if (process.argv.includes('--check')) {
    if (readFileSync(file, 'utf8') !== contents) throw new Error('Outdated catalog: ' + file)
  } else {
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, contents)
  }
}

const rows = entries.map(entry => JSON.stringify(entry)).join(',\n')
const header = JSON.stringify({ version, pobCommit: manifest.pobCommit })
publish(resolve(dir, version, 'catalog.json'), header.slice(0, -1) + ',"entries":[\n' + rows + '\n]}\n')
console.log(version, entries.length, 'entries')
publish(resolve(dir, 'icons.json'), JSON.stringify(icons, null, 2) + '\n')
