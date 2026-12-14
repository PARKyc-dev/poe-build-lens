// Pin file checksums only. The historical data itself stays outside the release.
import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { unzipSync } from 'fflate'

const versions = {
  '3_26': '8c60cab44c3604d8d0b04303643df8523d64d31a',
  '3_27': '80925d4cec9390294283742cfc4b78bf6a3a28e1',
  '3_28': 'f9f4f3b4ab6a3a37d2eb693265b5c73317ff42a6',
}
const core = unzipSync(await readFile(new URL('../public/pob/core.zip', import.meta.url)))
const paths = Object.keys(core).filter(path => /^Data\/(Skills\/(act|sup)_\w+|Uniques\/\w+)\.lua$/.test(path))
const history = {}
for (const [version, commit] of Object.entries(versions)) {
  const base = `https://raw.githubusercontent.com/PathOfBuildingCommunity/PathOfBuilding/${commit}/src/`
  const source = await (await fetch(base + 'GameVersions.lua')).text()
  if (source.match(/treeVersionList\s*=\s*\{[^}]+?"(\d+_\d+)"\s*\}/)?.[1] !== version) throw new Error(version)
  const files = {}
  for (let i = 0; i < paths.length; i += 5) {
    const batch = await Promise.all(paths.slice(i, i + 5).map(async path => {
      const response = await fetch(base + path)
      if (response.status === 404) return null
      if (!response.ok) throw new Error(path + ' ' + response.status)
      const bytes = new Uint8Array(await response.arrayBuffer())
      return [path, { byteSize: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') }]
    }))
    for (const record of batch) if (record) files[record[0]] = record[1]
  }
  history[version] = { commit, files }
  console.log(version, Object.keys(files).length)
}
await writeFile(new URL('../src/pob/history.json', import.meta.url), JSON.stringify(history, null, 2) + '\n')
