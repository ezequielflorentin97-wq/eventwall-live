// Cloudinary serves any size on the fly by inserting a transformation after
// /upload/. A 400px auto-quality thumbnail is ~20x lighter than the 1600px
// original the app stores, which is what keeps a gallery of hundreds of
// photos usable on a phone.
export function thumbUrl(url: string, width = 400): string {
  const marker = '/image/upload/'
  const at = url.indexOf(marker)
  if (at === -1) return url
  const head = url.slice(0, at + marker.length)
  return `${head}c_limit,w_${width},q_auto,f_auto/${url.slice(at + marker.length)}`
}

export type RecentPhoto = { url: string; publicId: string; createdAt: string }

// Merges the per-account "latest photos" lists (a folder's photos can be
// split across both Cloudinary accounts) into one newest-first list.
export function mergeRecent(lists: RecentPhoto[][], n: number): RecentPhoto[] {
  return lists
    .flat()
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0))
    .slice(0, n)
}

export function hasNewArrivals(seen: Set<string>, photos: { publicId: string }[]): boolean {
  return photos.some((p) => !seen.has(p.publicId))
}
