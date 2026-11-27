'use client'
import { useEffect, useRef, useState } from 'react'
import type { EventConfig } from '../../../lib/config'
import { fetchRecentEntries, type PhotoEntry } from '../useCloudinary'
import { GalleryVoteView } from './GalleryVoteView'
import { buildSlides, type Slide } from '../../../lib/buildSlides'
import { hasNewArrivals } from '../../../lib/photoScale'
import styles from '../EventApp.module.css'

// The TV only rotates the most recent photos (the full set lives in the
// gallery) and re-checks for new uploads often, so a guest sees theirs within
// seconds instead of after a full pass over every photo of the night.
const RECENT_COUNT = 20
const REFRESH_MS = 20_000
// The "vote for the best photo" slide shows once per pass (at the end),
// not between photos — Infinity disables the in-between ones.
const PROMO_EVERY = Infinity

export function DisplayView({ config, onBack }: { config: EventConfig; onBack: () => void }) {
  const [slides, setSlides] = useState<Slide<PhotoEntry>[]>([])
  const [index, setIndex] = useState(0)
  const [showRanking, setShowRanking] = useState(false)
  const signature = useRef('')
  const seen = useRef<Set<string>>(new Set())
  const slideCount = useRef(0)

  useEffect(() => {
    let cancelled = false

    async function refresh() {
      const recent = await fetchRecentEntries(config.cloudinaryFolder, RECENT_COUNT)
      if (cancelled) return
      const sig = recent.map((p) => p.publicId).join('|')
      if (sig === signature.current) return
      // After the first load, a brand-new photo jumps straight to the front.
      const jump = signature.current !== '' && hasNewArrivals(seen.current, recent)
      signature.current = sig
      recent.forEach((p) => seen.current.add(p.publicId))
      const built = buildSlides(recent, PROMO_EVERY)
      slideCount.current = built.length
      setSlides(built)
      setIndex((i) => (jump ? 0 : Math.min(i, Math.max(built.length - 1, 0))))
    }

    refresh()
    const refreshTimer = setInterval(refresh, REFRESH_MS)
    const slideTimer = setInterval(() => {
      if (slideCount.current > 0) setIndex((i) => (i + 1) % slideCount.current)
    }, config.slideshow.slideMs)

    return () => {
      cancelled = true
      clearInterval(refreshTimer)
      clearInterval(slideTimer)
    }
  }, [config.cloudinaryFolder, config.slideshow.slideMs])

  const current = slides[index]

  if (showRanking) {
    return <GalleryVoteView config={config} onBack={() => setShowRanking(false)} />
  }

  return (
    <div className={styles.stage}>
      <p className={styles.brandWatermark}>Recuerdos en vivo</p>
      {current?.kind === 'photo' && (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={current.photo.publicId} src={current.photo.url} alt="" className={styles.photo} />
      )}
      {current?.kind === 'promo' && (
        <div key={`promo-${index}`} className={styles.promoSlide}>
          <p className={styles.promoTitle} style={{ fontFamily: config.fonts.display, color: 'var(--primary)' }}>
            Votá las fotos que más te gusten
          </p>
          <p className={styles.promoLine}>desde ❤️ Me gusta</p>
          <p className={styles.promoPrize}>🏆 La foto más votada se lleva un premio</p>
        </div>
      )}
      {slides.length === 0 && <p className={styles.helperText}>Esperando las primeras fotos…</p>}
      <div className={styles.stageFooter}>
        <p
          className={styles.stageFooterText}
          style={{ fontFamily: config.fonts.display, color: 'var(--primary)' }}
          dangerouslySetInnerHTML={{ __html: config.texts.footerText }}
        />
        <p className={styles.voteHint}>Votá las fotos que más te gusten desde ❤️ Me gusta</p>
      </div>
      {config.logoUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={config.logoUrl} alt="" className={styles.stageLogo} />
      )}
      <button className={styles.backBtn} onClick={onBack}>
        ← Volver
      </button>
      <button className={styles.rankingCornerBtn} onClick={() => setShowRanking(true)}>
        🏆 Ranking
      </button>
    </div>
  )
}
