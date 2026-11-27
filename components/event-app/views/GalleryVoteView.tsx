'use client'
import { useEffect, useRef, useState } from 'react'
import type { EventConfig } from '../../../lib/config'
import { fetchPhotoEntries, type PhotoEntry } from '../useCloudinary'
import { castVote, uncastVote, fetchVotes, hasVoted } from '../useVotes'
import { sortByVotes } from '../../../lib/sortByVotes'
import { thumbUrl } from '../../../lib/photoScale'
import { HeartIcon } from '../HeartIcon'
import styles from '../EventApp.module.css'

type RankedPhoto = PhotoEntry & { votes: number }

// Every photo of the night is in the gallery, but only a page at a time is
// rendered (as light thumbnails) so hundreds of photos don't choke a phone.
const PAGE_SIZE = 24

export function GalleryVoteView({ config, onBack }: { config: EventConfig; onBack: () => void }) {
  const [ranked, setRanked] = useState<RankedPhoto[]>([])
  const [votedIds, setVotedIds] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(true)
  const [visible, setVisible] = useState(PAGE_SIZE)
  const sentinel = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    let cancelled = false
    Promise.all([fetchPhotoEntries(config.cloudinaryFolder), fetchVotes(config.cloudinaryFolder)]).then(([entries, votes]) => {
      if (cancelled) return
      const withVotes = entries.map((e) => ({ ...e, votes: votes[e.publicId] ?? 0 }))
      setRanked(sortByVotes(withVotes))
      setVotedIds(new Set(entries.filter((e) => hasVoted(config.cloudinaryFolder, e.publicId)).map((e) => e.publicId)))
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [config.cloudinaryFolder])

  const canObserve = typeof IntersectionObserver !== 'undefined'
  const limit = canObserve ? visible : ranked.length

  useEffect(() => {
    const el = sentinel.current
    if (!el || !canObserve || visible >= ranked.length) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) setVisible((v) => v + PAGE_SIZE)
      },
      { rootMargin: '600px' }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [visible, ranked.length, canObserve])

  async function handleVote(photoId: string) {
    const alreadyVoted = votedIds.has(photoId)
    const newCount = alreadyVoted
      ? await uncastVote(config.cloudinaryFolder, photoId)
      : await castVote(config.cloudinaryFolder, photoId)
    setRanked((prev) => sortByVotes(prev.map((p) => (p.publicId === photoId ? { ...p, votes: newCount } : p))))
    setVotedIds((prev) => {
      const next = new Set(prev)
      if (alreadyVoted) next.delete(photoId)
      else next.add(photoId)
      return next
    })
  }

  return (
    <div className={styles.screen}>
      <button className={styles.backBtn} onClick={onBack}>
        ← Volver
      </button>
      <h2
        className={styles.title}
        style={{ fontFamily: config.fonts.display, color: 'var(--primary)', fontSize: 'clamp(1.3rem, 4vw, 1.8rem)' }}
      >
        ❤️ Me gusta
      </h2>
      {loading && <p className={styles.helperText}>Cargando…</p>}
      {!loading && ranked.length === 0 && <p className={styles.helperText}>Todavía no hay fotos.</p>}
      <div className={styles.rankGrid}>
        {ranked.slice(0, limit).map((photo) => {
          const voted = votedIds.has(photo.publicId)
          return (
            <div key={photo.publicId} className={styles.rankCard}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={thumbUrl(photo.url)} alt="" loading="lazy" decoding="async" className={styles.rankImg} />
              <button className={styles.rankVoteBtn} onClick={() => handleVote(photo.publicId)}>
                <HeartIcon filled={voted} /> {photo.votes}
              </button>
            </div>
          )
        })}
      </div>
      {ranked.length > limit && <div ref={sentinel} style={{ height: 1 }} />}
    </div>
  )
}
