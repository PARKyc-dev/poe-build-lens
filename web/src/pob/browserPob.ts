import type { PassiveTree } from './passiveTree'
import type { BuildSummary } from '../build/buildInsight'
import type { MainSkillFlags } from '../build/offenceClassification'

export type Comparison = {
  status: 'UNCHANGED' | 'BUFFED' | 'NERFED' | 'CHANGED' | 'UNKNOWN' | 'REMOVED'
  before: string[]
  after: string[]
}

type Comparable = { reference?: string[]; comparison?: Comparison }

export type BrowserInspectEntry = { id: number; title: string }
export type BrowserEquipmentItem = Comparable & {
  slot: string
  name: string
  baseName: string | null
  rarity: string
  modifiers: string[]
  properties?: string[]
  requirements?: string[]
  enchantModifiers?: string[]
  implicitModifiers?: string[]
  explicitModifiers?: string[]
  influences?: string[]
  status?: string[]
  imageUrl?: string | null
}
export type BrowserJewelItem = Comparable & {
  socket: string
  name: string
  baseName: string | null
  rarity: string
  modifiers: string[]
  properties?: string[]
  requirements?: string[]
  enchantModifiers?: string[]
  implicitModifiers?: string[]
  explicitModifiers?: string[]
  influences?: string[]
  status?: string[]
  kind: 'jewel' | 'cluster'
  imageUrl?: string | null
}
export type BuildFactOffence = {
  name: string
  role: 'primary' | 'secondary'
  combinedDps: number
  delivery: string
  tags: string[]
  modifiers: Array<{ name: string; type: string; source: string; conditional: boolean }>
}

export type BuildFactSupportGem = Comparable & {
  effectId?: string
  name: string
  metadataId?: string
  level: number
  quality: number
  qualityType: string
  enabled: boolean
  awakened: boolean
  effects: string[]
  imageUrl?: string | null
}

export type BuildFactSkill = Comparable & {
  effectId?: string
  effects?: string[]
  name: string
  metadataId?: string
  level: number
  quality: number
  qualityType: string
  enabled: boolean
  awakened: boolean
  supports: BuildFactSupportGem[]
  imageUrl?: string | null
}

export type BuildFactPassive = {
  name: string
  kind: 'notable' | 'keystone' | 'mastery'
  effects: string[]
  tags: string[]
}

export type BuildFactAscendancy = {
  ascendancyName: string
  name: string
  effects: string[]
  tags: string[]
}

export type BuildFactDefence = {
  kind: string
  value: number
}

export type BuildFactBuff = {
  name: string
  kind: string
  appliesTo: string
  tags: string[]
}

export type BrowserSkillTooltip = {
  name: string
  details: string[]
}

export type BuildFactMobility = {
  name: string
}

export type BuildFactItem = {
  slot: string
  name: string
  baseName: string | null
  rarity: string
  modifiers: string[]
  tags: string[]
}

export type BuildFactJewel = BrowserJewelItem & { tags: string[] }

export type BuildFactPerformance = {
  totalDps?: number
  combinedDps?: number
  life?: number
  energyShield?: number
  mana?: number
  armour?: number
  evasion?: number
  totalEhp?: number
}

export type OperationFact = {
  sourceType: 'skill' | 'item' | 'passive' | 'ascendancy' | 'buff'
  sourceName: string
  action: 'consume' | 'gain' | 'trigger' | 'maintain' | 'reserve' | 'cooldown' | 'on-kill' | 'on-hit' | 'on-damaged' | 'convert' | 'enhance'
  subject: string
  effects: string[]
}

export type BuildFacts = {
  conditions?: Record<string, boolean | number>
  offence: BuildFactOffence[]
  skills: BuildFactSkill[]
  defence: BuildFactDefence[]
  buffs: BuildFactBuff[]
  mobility: BuildFactMobility[]
  passives: BuildFactPassive[]
  ascendancies: BuildFactAscendancy[]
  passiveTags: string[]
  items: BuildFactItem[]
  jewels: BuildFactJewel[]
  operationFacts: OperationFact[]
  performance: BuildFactPerformance
}

export type BrowserInspectResult = {
  sourceXml?: string
  originalVersion?: string
  latestVersion?: string
  dataCommit?: string
  historyUnavailable?: boolean
  specs: BrowserInspectEntry[]
  skillSets: BrowserInspectEntry[]
  itemSets: BrowserInspectEntry[]
  activeSpec: number
  activeSkillSet: number
  activeItemSet: number
  activeSkillName: string | null
  mainSkillFlags: MainSkillFlags | null
  skillTooltips: BrowserSkillTooltip[]
  buildFacts: BuildFacts
  summary: BuildSummary
  equipment: BrowserEquipmentItem[]
  jewels: BrowserJewelItem[]
  tree: PassiveTree
}

type WorkerResponse =
  | { type: 'analyzed'; requestId: number; result: BrowserInspectResult }
  | { type: 'error'; requestId: number; message: string }

let worker: Worker | undefined
let nextRequestId = 1

function getWorker() {
  worker ??= new Worker(new URL('./pob.worker.ts', import.meta.url), { type: 'module' })
  return worker
}

export function inspectBuildInBrowser(input: string, targetVersion?: string): Promise<BrowserInspectResult> {
  const requestId = nextRequestId++
  return new Promise((resolve, reject) => {
    const runtime = getWorker()
    const onMessage = ({ data }: MessageEvent<WorkerResponse>) => {
      if (data.requestId !== requestId) return
      runtime.removeEventListener('message', onMessage)
      if (data.type === 'analyzed') resolve(data.result)
      else reject(new Error(data.message))
    }
    runtime.addEventListener('message', onMessage)
    runtime.postMessage({ type: 'inspect', requestId, input, targetVersion })
  })
}
