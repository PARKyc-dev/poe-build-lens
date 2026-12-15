import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'

export function releaseTag(tag) {
  if (!/^v\d+\.\d+\.\d+$/.test(tag)) throw new Error('Invalid PoB release tag: ' + tag)
  return tag
}

export function latestTree(source) {
  const version = source.match(/treeVersionList\s*=\s*\{[^}]+?"(\d+_\d+)"\s*\}/)?.[1]
  if (!version) throw new Error('Cannot determine latest PoB tree')
  return version
}

export function cleanCache(dir, current) {
  if (!/^[a-f0-9]{40}$/.test(current)) throw new Error('Invalid pinned commit')
  if (!existsSync(dir)) return
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue
    const path = join(dir, entry.name)
    let commit = entry.name
    if (entry.name === 'fixtures' && existsSync(join(path, 'manifest.json'))) {
      commit = JSON.parse(readFileSync(join(path, 'manifest.json'))).pobCommit
    }
    if (entry.name === 'PathOfBuilding' && existsSync(join(path, '.git'))) {
      commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: path, encoding: 'utf8' }).trim()
    }
    if (!/^[a-f0-9]{40}$/.test(commit) || commit === current) continue
    console.log('Removing stale PoB cache:', path)
    rmSync(path, { recursive: true })
  }
}
