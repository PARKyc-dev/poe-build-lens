import icons from '../../../data/catalog/icons.json'

const images: Record<string, string> = icons.gems

export function resolveGemImage(metadataId: string | undefined): string | null {
  return metadataId && Object.hasOwn(images, metadataId) ? images[metadataId] : null
}
