import { describe, it, expect } from 'vitest'
import { thumbUrl, hasNewArrivals, mergeRecent } from '../../lib/photoScale'

describe('mergeRecent', () => {
  const p = (publicId: string, createdAt: string) => ({ url: `u/${publicId}`, publicId, createdAt })

  it('merges accounts and returns the newest first', () => {
    const a = [p('a1', '2026-11-27T20:00:03Z'), p('a2', '2026-11-27T20:00:01Z')]
    const b = [p('b1', '2026-11-27T20:00:02Z')]
    expect(mergeRecent([a, b], 10).map((x) => x.publicId)).toEqual(['a1', 'b1', 'a2'])
  })

  it('keeps only the n most recent', () => {
    const a = [p('a1', '2026-11-27T20:00:03Z'), p('a2', '2026-11-27T20:00:02Z'), p('a3', '2026-11-27T20:00:01Z')]
    expect(mergeRecent([a], 2).map((x) => x.publicId)).toEqual(['a1', 'a2'])
  })

  it('returns an empty list when nothing came back', () => {
    expect(mergeRecent([[], []], 5)).toEqual([])
  })
})

describe('thumbUrl', () => {
  const url = 'https://res.cloudinary.com/dberfji8v/image/upload/v1700000000/evento/abc123.jpg'

  it('inserts a size-limited, auto-quality transformation after /upload/', () => {
    expect(thumbUrl(url, 400)).toBe(
      'https://res.cloudinary.com/dberfji8v/image/upload/c_limit,w_400,q_auto,f_auto/v1700000000/evento/abc123.jpg'
    )
  })

  it('defaults to a 400px width', () => {
    expect(thumbUrl(url)).toContain('/c_limit,w_400,q_auto,f_auto/')
  })

  it('returns the url untouched when it is not a Cloudinary upload url', () => {
    expect(thumbUrl('https://example.com/foto.jpg')).toBe('https://example.com/foto.jpg')
  })
})

describe('hasNewArrivals', () => {
  const photos = (...ids: string[]) => ids.map((publicId) => ({ publicId }))

  it('is true when a photo has not been seen before', () => {
    expect(hasNewArrivals(new Set(['a', 'b']), photos('c', 'a', 'b'))).toBe(true)
  })

  it('is false when every photo was already seen', () => {
    expect(hasNewArrivals(new Set(['a', 'b']), photos('a', 'b'))).toBe(false)
  })

  it('is false for an empty list', () => {
    expect(hasNewArrivals(new Set(['a']), [])).toBe(false)
  })
})
