import { createHash } from 'node:crypto'
import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { latestTree as readLatestTree } from './pob-maintenance.mjs'
import { zipSync } from 'fflate'

const webRoot = fileURLToPath(new URL('..', import.meta.url))
const outputRoot = process.argv[3] ?? join(webRoot, 'public/pob')
const lock = Object.fromEntries((await readFile(process.argv[2] ?? join(webRoot, 'pob/pob.lock'), 'utf8'))
  .trim().split('\n').map((line) => line.split('=')))
const pobRoot = join(webRoot, 'pob/.cache', lock.POB_COMMIT)
const latestTree = readLatestTree(await readFile(join(pobRoot, 'src/GameVersions.lua'), 'utf8'))

async function filesAt(root, current = root) {
  const entries = await readdir(current, { withFileTypes: true })
  const files = await Promise.all(entries.map(async (entry) => {
    const path = join(current, entry.name)
    return entry.isDirectory() ? filesAt(root, path) : [path]
  }))
  return files.flat()
}

async function makeArchive(files) {
  const entries = await Promise.all(files.map(async ({ path, target }) => [target, new Uint8Array(await readFile(path))]))
  return zipSync(Object.fromEntries(entries), { level: 9, mtime: new Date(2000, 0, 1) })
}

function descriptor(path, bytes) {
  return {
    url: path,
    byteSize: bytes.byteLength,
    sha256: createHash('sha256').update(bytes).digest('hex'),
  }
}

const sourceRoot = join(pobRoot, 'src')
const sourceFiles = (await filesAt(sourceRoot)).filter((path) => {
  const sourcePath = relative(sourceRoot, path)
  return !sourcePath.startsWith('TreeData/')
    && !(sourcePath.startsWith('Data/TimelessJewelData/') && !sourcePath.endsWith('.lua'))
})
const runtimeFiles = await filesAt(join(pobRoot, 'runtime/lua'))
const coreFiles = [
  ...sourceFiles.map((path) => ({ path, target: relative(sourceRoot, path) })),
  ...runtimeFiles.map((path) => ({ path, target: relative(pobRoot, path) })),
  { path: join(pobRoot, 'manifest.xml'), target: 'manifest.xml' },
  { path: join(sourceRoot, `TreeData/${latestTree}/tree.lua`), target: `TreeData/${latestTree}/tree.lua` },
  { path: join(sourceRoot, `TreeData/${latestTree}/sprites.lua`), target: `TreeData/${latestTree}/sprites.lua` },
  { path: join(sourceRoot, 'TreeData/3_19/Assets.lua'), target: 'TreeData/3_19/Assets.lua' },
  { path: join(sourceRoot, 'TreeData/legion/tree-legion.lua'), target: 'TreeData/legion/tree-legion.lua' },
]

const core = await makeArchive(coreFiles)
const trees = {}
const upstream = lock.POB_REPOSITORY.replace('https://github.com/', 'https://raw.githubusercontent.com/').replace(/\.git$/, '')
for (const entry of await readdir(join(sourceRoot, 'TreeData'), { withFileTypes: true })) {
  if (!entry.isDirectory() || entry.name === 'legion') continue
  const key = entry.name
  const files = await readdir(join(sourceRoot, 'TreeData', key))
  if (!files.includes('tree.lua')) continue
  trees[key] = []
  if (key === latestTree) continue
  for (const file of ['tree.lua', 'sprites.lua']) {
    if (!files.includes(file)) continue
    const path = `TreeData/${key}/${file}`
    const url = `${upstream}/${lock.POB_COMMIT}/src/${path}`
    trees[key].push({ path, ...descriptor(url, await readFile(join(sourceRoot, path))) })
  }
}

await mkdir(outputRoot, { recursive: true })
await writeFile(join(outputRoot, 'core.zip'), core)
await cp(join(pobRoot, 'LICENSE.md'), join(outputRoot, 'LICENSE.md'))
await writeFile(join(outputRoot, 'manifest.json'), JSON.stringify({
  schemaVersion: 2,
  pobTag: lock.POB_TAG,
  pobCommit: lock.POB_COMMIT,
  sourceLicense: '/pob/LICENSE.md',
  core: descriptor('/pob/core.zip', core),
  latestTree,
  trees,
}, null, 2) + '\n')
