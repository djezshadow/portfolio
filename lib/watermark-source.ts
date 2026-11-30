export function isWatermarkPermanent(photo: { url: string; bakedFullUrl?: string | null }) {
  return Boolean(photo.bakedFullUrl && photo.bakedFullUrl === photo.url);
}
