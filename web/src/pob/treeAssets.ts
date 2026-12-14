type Asset = { url: string; byteSize: number; sha256: string }
type TreeFile = Asset & { path: string }
export type TreeManifest = { latestTree: string; trees: Record<string, TreeFile[]> }
export type Manifest = TreeManifest & { core: Asset; pobCommit: string }

async function verified(asset: Asset, response: Response) {
  const bytes = new Uint8Array(await response.arrayBuffer())
  if (bytes.byteLength !== asset.byteSize) throw new Error('PoB 자산 크기가 일치하지 않습니다.')
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  const hex = Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, '0')).join('')
  if (hex !== asset.sha256) throw new Error('PoB 자산 무결성 검증에 실패했습니다.')
  return bytes
}

export async function fetchVerified(asset: Asset) {
  const response = await fetch(asset.url, { credentials: 'omit', referrerPolicy: 'no-referrer' })
  if (!response.ok) throw new Error(`PoB 자산 다운로드 실패 (HTTP ${response.status})`)
  return verified(asset, response)
}

export async function cachedAsset(file: Asset) {
  const cache = await globalThis.caches?.open('poe-lens-trees-v1').catch(() => undefined)
  const response = await cache?.match(file.url).catch(() => undefined)
  if (response) {
    try {
      return await verified(file, response)
    } catch {
      await cache?.delete(file.url).catch(() => false)
    }
  }
  const bytes = await fetchVerified(file)
  // Private browsing or quota limits may prevent persistent storage.
  await cache?.put(file.url, new Response(bytes)).catch(() => undefined)
  return bytes
}

export async function loadTrees(manifest: TreeManifest, versions: string[], mount: (path: string, bytes: Uint8Array) => Promise<void>) {
  for (const version of new Set(versions)) {
    if (version === manifest.latestTree) continue
    if (!Object.hasOwn(manifest.trees, version)) throw new Error(`PoB 트리 데이터 ${version}을 지원하지 않습니다.`)
    try {
      await Promise.all(manifest.trees[version].map(async file => mount(file.path, await cachedAsset(file))))
    } catch (error) {
      const reason = error instanceof Error ? error.message : ''
      throw new Error(`PoB ${version.replace('_', '.')} 트리를 불러오지 못했습니다. ${reason} 다시 시도해 주세요.`)
    }
  }
}
