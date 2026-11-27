import 'server-only'
import { mergeRecent, type RecentPhoto } from './photoScale'

// The 2 legacy free Cloudinary accounts (see lib/cloudinaryClouds.ts). The
// unsigned upload preset guests use can't delete or report usage — that
// needs the Admin API (API key + secret from each account's dashboard,
// under Settings → Access Keys). Each account gets its own optional
// credential pair since we haven't consolidated to one paid account yet.
const ADMIN_CLOUDS = [
  { name: 'dberfji8v', apiKey: process.env.CLOUDINARY_DBERFJI8V_API_KEY, apiSecret: process.env.CLOUDINARY_DBERFJI8V_API_SECRET },
  { name: 'dtoq7eqee', apiKey: process.env.CLOUDINARY_DTOQ7EQEE_API_KEY, apiSecret: process.env.CLOUDINARY_DTOQ7EQEE_API_SECRET },
] as const

function configuredClouds() {
  return ADMIN_CLOUDS.filter((c) => c.apiKey && c.apiSecret)
}

function authHeader(apiKey: string, apiSecret: string) {
  return `Basic ${Buffer.from(`${apiKey}:${apiSecret}`).toString('base64')}`
}

export type DeleteFolderResult = {
  totalDeleted: number
  perAccount: { cloud: string; deleted?: number; error?: string }[]
  skipped: string[]
}

// Tries every account that has Admin API credentials configured (a folder's
// photos can be split across both, since upload falls back from the
// primary account to the secondary on error) and reports per-account
// results instead of stopping at the first success/failure.
export async function deleteFolderPhotos(folder: string): Promise<DeleteFolderResult> {
  const clouds = configuredClouds()
  const skipped = ADMIN_CLOUDS.filter((c) => !c.apiKey || !c.apiSecret).map((c) => c.name)

  if (clouds.length === 0) {
    throw new Error(
      'No hay credenciales de Admin API configuradas para ninguna cuenta de Cloudinary (CLOUDINARY_DBERFJI8V_API_KEY/SECRET, CLOUDINARY_DTOQ7EQEE_API_KEY/SECRET) — no se puede borrar todavía.'
    )
  }

  const perAccount: DeleteFolderResult['perAccount'] = []
  let totalDeleted = 0

  for (const cloud of clouds) {
    try {
      const res = await fetch(
        `https://api.cloudinary.com/v1_1/${cloud.name}/resources/image/upload?prefix=${encodeURIComponent(folder)}`,
        { method: 'DELETE', headers: { Authorization: authHeader(cloud.apiKey!, cloud.apiSecret!) } }
      )
      if (!res.ok) {
        perAccount.push({ cloud: cloud.name, error: `HTTP ${res.status}: ${await res.text()}` })
        continue
      }
      const body = (await res.json()) as { deleted?: Record<string, string> }
      const deleted = Object.keys(body.deleted ?? {}).length
      perAccount.push({ cloud: cloud.name, deleted })
      totalDeleted += deleted
    } catch (err) {
      perAccount.push({ cloud: cloud.name, error: err instanceof Error ? err.message : String(err) })
    }
  }

  return { totalDeleted, perAccount, skipped }
}

// Cloudinary's public list (res.cloudinary.com/.../image/list/<tag>.json) lags
// up to ~60s behind a new upload no matter how it's requested. The Admin API
// reflects an upload instantly, so the TV slideshow reads its "latest photos"
// from here (via /api/recent), with a short in-memory cache so several
// screens don't burn the account's 500 Admin API calls/hour.
const RECENT_TTL_MS = 8000
const recentCache = new Map<string, { at: number; photos: RecentPhoto[] }>()

export async function fetchRecentPhotos(folder: string, n: number): Promise<RecentPhoto[]> {
  const key = `${folder}:${n}`
  const hit = recentCache.get(key)
  if (hit && Date.now() - hit.at < RECENT_TTL_MS) return hit.photos

  const clouds = configuredClouds()
  if (clouds.length === 0) throw new Error('Sin credenciales de Admin API de Cloudinary')

  const results = await Promise.allSettled(
    clouds.map(async (cloud) => {
      const res = await fetch(
        `https://api.cloudinary.com/v1_1/${cloud.name}/resources/image/tags/${encodeURIComponent(folder)}?max_results=${n}&direction=desc`,
        { headers: { Authorization: authHeader(cloud.apiKey!, cloud.apiSecret!) }, cache: 'no-store' }
      )
      if (res.status === 404) return [] as RecentPhoto[]
      if (!res.ok) throw new Error(`Cloudinary ${cloud.name} respondió ${res.status}`)
      const body = (await res.json()) as {
        resources?: { public_id: string; version: number; format: string; created_at: string }[]
      }
      return (body.resources ?? []).map((r) => ({
        url: `https://res.cloudinary.com/${cloud.name}/image/upload/v${r.version}/${r.public_id}.${r.format}`,
        publicId: r.public_id,
        createdAt: r.created_at,
      }))
    })
  )

  const ok = results.filter((r): r is PromiseFulfilledResult<RecentPhoto[]> => r.status === 'fulfilled')
  if (ok.length === 0) throw new Error('No se pudo consultar ninguna cuenta de Cloudinary')

  const photos = mergeRecent(ok.map((r) => r.value), n)
  recentCache.set(key, { at: Date.now(), photos })
  return photos
}

export type CloudUsage = {
  cloud: string
  plan: string
  credits: { used: number; limit: number | null }
  storageBytes: number
  transformations: number
  requests: number
}

export type UsageReport = {
  accounts: CloudUsage[]
  skipped: string[]
}

// Cloudinary's free tier is measured in "credits" (storage + transformations
// + bandwidth combined) rather than a flat GB number — this surfaces the
// same number Cloudinary's own dashboard shows, so "¿estamos OK de
// almacenamiento?" has a real answer instead of a guess.
export async function fetchStorageUsage(): Promise<UsageReport> {
  const clouds = configuredClouds()
  const skipped = ADMIN_CLOUDS.filter((c) => !c.apiKey || !c.apiSecret).map((c) => c.name)

  const accounts: CloudUsage[] = []
  for (const cloud of clouds) {
    const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud.name}/usage`, {
      headers: { Authorization: authHeader(cloud.apiKey!, cloud.apiSecret!) },
    })
    if (!res.ok) {
      throw new Error(`Cloudinary Admin API (usage, ${cloud.name}) respondió ${res.status}: ${await res.text()}`)
    }
    const body = await res.json()
    accounts.push({
      cloud: cloud.name,
      plan: body.plan ?? 'unknown',
      credits: {
        used: body.credits?.usage ?? 0,
        limit: body.credits?.limit ?? null,
      },
      storageBytes: body.storage?.usage ?? 0,
      transformations: body.transformations?.usage ?? 0,
      requests: body.requests ?? 0,
    })
  }

  return { accounts, skipped }
}
