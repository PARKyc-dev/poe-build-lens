/// <reference lib="webworker" />

import { unzipSync } from 'fflate'
import { LuaFactory } from 'wasmoon'

import bridgeSource from './bridge.lua?raw'
import type { BuildSummary } from '../build/buildInsight'
import type { MainSkillFlags } from '../build/offenceClassification'
import type { PassiveTree } from './passiveTree'
import type { BrowserJewelItem, BrowserSkillTooltip, BuildFacts } from './browserPob'
import { resolvePobInput } from './pobInput'
import { resolveItemImage } from './itemAssetResolver'
import { resolveGemImage } from './gemAssetResolver'

type InspectEntry = { id: number; title: string }
type EquipmentItem = { slot: string; name: string; baseName: string | null; rarity: string; modifiers: string[]; imageUrl?: string | null }
type BrowserInspectResult = {
  specs: InspectEntry[]
  skillSets: InspectEntry[]
  itemSets: InspectEntry[]
  activeSpec: number
  activeSkillSet: number
  activeItemSet: number
  activeSkillName: string | null
  mainSkillFlags: MainSkillFlags | null
  skillTooltips: BrowserSkillTooltip[]
  buildFacts: BuildFacts
  summary: BuildSummary
  equipment: EquipmentItem[]
  jewels: BrowserJewelItem[]
  tree: PassiveTree
}
type Asset = { url: string; byteSize: number; sha256: string }
type Manifest = { latestTree: string; core: Asset; trees: Record<string, Asset> }
type Request = { type: 'inspect'; requestId: number; input: string; targetVersion?: string }
type Response =
  | { type: 'analyzed'; requestId: number; result: BrowserInspectResult }
  | { type: 'error'; requestId: number; message: string }

let cachedEngine: { key: string; runtime: ReturnType<LuaFactory['createEngine']> } | undefined
let manifestPromise: Promise<Manifest> | undefined

async function decodeInput(input: string): Promise<string> {
  const value = await resolvePobInput(input)
  if (value.startsWith('<')) return value
  const padded = value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - value.length % 4) % 4)
  const binary = Uint8Array.from(atob(padded), (character) => character.charCodeAt(0))
  return new Response(new Blob([binary]).stream().pipeThrough(new DecompressionStream('deflate'))).text()
}

async function verify(asset: Asset, bytes: Uint8Array) {
  if (bytes.byteLength !== asset.byteSize) throw new Error('PoB 자산 크기가 일치하지 않습니다.')
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes.slice().buffer))]
    .map((value) => value.toString(16).padStart(2, '0')).join('')
  if (hash !== asset.sha256) throw new Error('PoB 자산 무결성 검증에 실패했습니다.')
}

async function mountArchive(factory: LuaFactory, asset: Asset) {
  const bytes = new Uint8Array(await (await fetch(asset.url)).arrayBuffer())
  await verify(asset, bytes)
  await Promise.all(Object.entries(unzipSync(bytes)).map(([path, content]) => factory.mountFile(path, content)))
}

async function manifest() {
  manifestPromise ??= fetch('/pob/manifest.json').then(async (response) => {
    if (!response.ok) throw new Error('PoB 자산 목록을 불러올 수 없습니다.')
    return response.json() as Promise<Manifest>
  })
  return manifestPromise
}

function treeVersionsFromXml(xml: string) {
  const tree = /<Tree\b[^>]*>([\s\S]*?)<\/Tree>/.exec(xml)?.[1]
  const versions = Array.from((tree ?? '').matchAll(/<Spec\b[^>]*\btreeVersion="([^"]+)"/g), match => match[1])
  if (!versions.length) throw new Error('PoB 내보내기에 패시브 트리 버전이 없습니다.')
  return versions
}

async function engine(versions: string[]) {
  const currentManifest = await manifest()
  const required = [...new Set(versions)].filter(v => v !== currentManifest.latestTree).sort()
  const key = required.join(',')
  if (cachedEngine?.key === key) return cachedEngine.runtime
  const runtime = (async () => {
    const factory = new LuaFactory(new URL('../../node_modules/wasmoon/dist/glue.wasm', import.meta.url).href)
    await mountArchive(factory, currentManifest.core)
    for (const treeVersion of required) {
      const asset = Object.hasOwn(currentManifest.trees, treeVersion) && currentManifest.trees[treeVersion]
      if (!asset) throw new Error(`PoB 트리 데이터 ${treeVersion}을 지원하지 않습니다.`)
      await mountArchive(factory, asset)
    }
    await factory.mountFile('bridge.lua', bridgeSource)
    const created = await factory.createEngine()
    await created.doFile('bridge.lua')
    return created
  })()
  cachedEngine = { key, runtime }
  return runtime
}

async function inspect(input: string, targetVersion?: string): Promise<BrowserInspectResult> {
  const xml = await decodeInput(input)
  if (!xml.includes('<PathOfBuilding')) throw new Error('유효한 PoB 코드 또는 XML을 입력하세요.')
  const versions = treeVersionsFromXml(xml)
  if (targetVersion) versions.push(targetVersion)
  const runtime = await engine(versions)
  const load = runtime.global.get('inspectBuild') as (xml: string, spec?: number, target?: string) => string
  const result = JSON.parse(await load(xml, undefined, targetVersion)) as BrowserInspectResult
  if (targetVersion && result.tree.version !== targetVersion) throw new Error('선택한 트리 버전으로 변환하지 못했습니다.')
  result.equipment = result.equipment.map((item) => ({ ...item, imageUrl: resolveItemImage(item) }))
  result.jewels = result.jewels.map((item) => ({ ...item, imageUrl: resolveItemImage(item) }))
  result.buildFacts.skills = result.buildFacts.skills.map((skill) => ({
    ...skill,
    imageUrl: resolveGemImage(skill.metadataId),
    supports: skill.supports.map((support) => ({ ...support, imageUrl: resolveGemImage(support.metadataId) })),
  }))
  return result
}

self.onmessage = async ({ data }: MessageEvent<Request>) => {
  if (data.type !== 'inspect') return
  try {
    const result = await inspect(data.input, data.targetVersion)
    self.postMessage({ type: 'analyzed', requestId: data.requestId, result } satisfies Response)
  } catch (error) {
    self.postMessage({
      type: 'error',
      requestId: data.requestId,
      message: error instanceof Error ? error.message : '브라우저 PoB 엔진 실행에 실패했습니다.',
    } satisfies Response)
  }
}
