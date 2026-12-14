import icons from '../../../data/catalog/icons.json'

type ItemIdentity = {
  name: string
  baseName: string | null
}

const images: Record<string, string> = icons.items

export function resolveItemImage(item: ItemIdentity): string | null {
  for (const key of [item.baseName, item.name]) {
    if (key && Object.hasOwn(images, key)) return images[key]
  }
  return null
}
