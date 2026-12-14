export async function getTreeVersions(): Promise<string[]> {
  const response = await fetch('/pob/manifest.json')
  if (!response.ok) throw new Error('트리 버전 목록을 불러올 수 없습니다.')
  const { trees } = await response.json()
  return Object.keys(trees).sort((a, b) => b.localeCompare(a, 'en', { numeric: true }))
}

export function treeLabel(version: string) {
  return version.replace('_', '.').replaceAll('_', ' ')
}
