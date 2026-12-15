import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, rmdirSync, readdirSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { unzipSync } from 'fflate'
import { cleanCache, releaseTag } from './pob-maintenance.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
process.chdir(root)
const [command, requested] = process.argv.slice(2)
const lockPath = 'web/pob/pob.lock'
const cache = 'web/pob/.cache'
const assets = 'web/public/pob'
const readJson = path => JSON.parse(readFileSync(path))
const old = readJson(assets + '/manifest.json')
const lock = Object.fromEntries(readFileSync(lockPath, 'utf8').trim().split('\n').map(line => line.split('=')))
const repository = lock.POB_REPOSITORY

function resolveRelease() {
  const tag = releaseTag(requested ?? JSON.parse(execFileSync('curl', [
    '-fsSL', 'https://api.github.com/repos/PathOfBuildingCommunity/PathOfBuilding/releases/latest',
  ])).tag_name)
  const ref = 'refs/tags/' + tag
  const refs = execFileSync('git', ['ls-remote', '--tags', repository, ref, ref + '^{}'], { encoding: 'utf8' })
  const commit = refs.trim().split('\n').at(-1).split('\t')[0]
  if (!/^[a-f0-9]{40}$/.test(commit)) throw new Error('Unknown PoB release: ' + tag)
  return { POB_REPOSITORY: repository, POB_TAG: tag, POB_COMMIT: commit }
}

function archiveReferences(stage) {
  const history = readJson('web/src/pob/history.json')
  const bytes = readFileSync(assets + '/core.zip')
  if (createHash('sha256').update(bytes).digest('hex') !== old.core.sha256) throw new Error('Invalid previous core')
  const files = {}
  for (const [path, data] of Object.entries(unzipSync(bytes))) {
    if (/^Data\/(Skills\/(act|sup)_\w+|Uniques\/\w+)\.lua$/.test(path)) {
      files[path] = { byteSize: data.length, sha256: createHash('sha256').update(data).digest('hex') }
    }
  }
  history[old.latestTree] = { commit: old.pobCommit, files }
  writeFileSync(join(stage, 'history.json'), JSON.stringify(history, null, 2) + '\n')
}

function pruneCatalog(version) {
  for (const entry of readdirSync('data/catalog', { withFileTypes: true })) {
    if (!entry.isDirectory() || !/^\d+\.\d+$/.test(entry.name) || entry.name === version) continue
    const dir = join('data/catalog', entry.name)
    rmSync(join(dir, 'catalog.json'), { force: true })
    if (!readdirSync(dir).length) rmdirSync(dir)
  }
}

function build(pin) {
  const stage = mkdtempSync(join(root, 'web/pob/stage-'))
  try {
    const stagedLock = join(stage, 'pob.lock')
    writeFileSync(stagedLock, Object.entries(pin).map(([key, value]) => key + '=' + value + '\n').join(''))
    const options = { stdio: 'inherit', env: { ...process.env, POB_STAGE: stage } }
    execFileSync('sh', ['web/pob/fetch-pob.sh', stagedLock], options)
    execFileSync(process.execPath, ['web/scripts/pack-pob.mjs', stagedLock, join(stage, assets)], options)
    execFileSync(process.execPath, ['worker/catalog.mjs'], options)
    execFileSync(process.execPath, [
      'node_modules/vitest/vitest.mjs', 'run', 'src/pob/buildFacts.integration.test.ts', '-t', 'converts the active tree',
    ], { ...options, cwd: 'web' })
    const next = readJson(join(stage, assets, 'manifest.json'))
    const version = next.latestTree.replace('_', '.')
    const catalog = 'data/catalog/' + version + '/catalog.json'
    if (old.latestTree !== next.latestTree) archiveReferences(stage)
    mkdirSync(dirname(catalog), { recursive: true })
    for (const file of ['core.zip', 'LICENSE.md', 'manifest.json'].map(name => join(assets, name)).concat(catalog, 'data/catalog/icons.json')) {
      renameSync(join(stage, file), file)
    }
    if (old.latestTree !== next.latestTree) renameSync(join(stage, 'history.json'), 'web/src/pob/history.json')
    renameSync(stagedLock, lockPath)
    pruneCatalog(version)
    console.log('PoB', next.pobTag, 'tree', version)
  } finally {
    rmSync(stage, { recursive: true, force: true })
  }
}

if (command === 'clean') {
  if (old.pobCommit !== lock.POB_COMMIT) throw new Error('PoB manifest and lock differ')
  cleanCache(cache, lock.POB_COMMIT)
  pruneCatalog(old.latestTree.replace('_', '.'))
} else if (command === 'update') build(resolveRelease())
else if (command === 'pack') build(lock)
else throw new Error('Expected update, pack or clean')
