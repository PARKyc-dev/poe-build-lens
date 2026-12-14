import type { BrowserInspectResult } from './browserPob'
import { compareLines, uniqueLines } from './comparison'
import history from './history.json'
import { cachedAsset } from './treeAssets'

type Release = { commit: string; files: Record<string, { byteSize: number; sha256: string }> }
type Describe = (block: string, level: number, quality: number) => string
const releases: Record<string, Release> = history

function skillBlock(text: string, id: string) {
  const start = text.indexOf(`skills["${id}"] = {`)
  if (start < 0) return undefined
  const end = text.indexOf('\n}', start)
  return end === -1 ? undefined : text.slice(start, end)
}

function uniqueBlock(text: string, name: string, base: string | null) {
  const blocks = [...text.matchAll(/\[\[\s*([\s\S]*?)\]\]/g)].map(match => match[1])
    .filter(block => block.startsWith(name + '\n' + base + '\n'))
  return blocks.length === 1 ? blocks[0] : undefined
}

export function referenceReader(core: Record<string, Uint8Array>, describe: Describe) {
  const decoder = new TextDecoder()
  const sources = Object.entries(core)
    .filter(([path]) => /^Data\/(Skills\/(act|sup)_\w+|Uniques\/\w+)\.lua$/.test(path))
    .map(([path, bytes]) => ({ path, text: decoder.decode(bytes) }))

  return async (result: BrowserInspectResult, latest: string) => {
    const original = result.originalVersion ?? result.tree.version
    const previous = original !== latest
    const release = releases[original]
    const pending = new Map<string, Promise<string | undefined>>()
    function download(path: string) {
      const file = release?.files[path]
      if (!file) return undefined
      if (!pending.has(path)) {
        const url = `https://raw.githubusercontent.com/PathOfBuildingCommunity/PathOfBuilding/${release.commit}/src/${path}`
        pending.set(path, cachedAsset({ url, ...file }).then(bytes => decoder.decode(bytes)).catch(() => {
          result.historyUnavailable = true
          return undefined
        }))
      }
      return pending.get(path)
    }

    const items = [...result.equipment, ...result.jewels]
    const gems = result.buildFacts.skills.flatMap(skill => [skill, ...skill.supports])
    await Promise.all(items.map(async item => {
      const file = item.rarity === 'UNIQUE' && item.baseName
        ? sources.find(source => source.path.startsWith('Data/Uniques/') &&
          source.text.includes('\n' + item.name + '\n' + item.baseName + '\n'))
        : undefined
      function lines(text?: string) {
        const block = text && uniqueBlock(text, item.name, item.baseName)
        return block ? uniqueLines(block) : undefined
      }
      const current = lines(file?.text)
      item.reference = previous ? file && lines(await download(file.path)) : current
      if (previous) item.comparison = compareLines(item.reference, current)
    }))
    await Promise.all(gems.map(async gem => {
      const id = gem.effectId
      const file = id && gem.qualityType === 'Default' && gem.metadataId
        ? sources.find(source => source.path.startsWith('Data/Skills/') && source.text.includes(`skills["${id}"] = {`))
        : undefined
      function lines(text?: string) {
        const block = text && id && skillBlock(text, id)
        if (!block) return undefined
        return (JSON.parse(describe(block, gem.level, gem.quality)) as string[] | null) ?? undefined
      }
      const current = lines(file?.text)
      gem.reference = previous ? file && lines(await download(file.path)) : current
      if (previous) gem.comparison = compareLines(gem.reference, current)
    }))
  }
}
