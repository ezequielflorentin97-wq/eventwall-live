import QRCode from 'qrcode'
import { getSupabaseServerClient } from '../../../../lib/supabaseServer'
import { isLocalMode } from '../../../../lib/localMode'
import { getEventBySlug } from '../../../../lib/db/localStore'
import { buildQrPage } from '../../../../lib/qrPage'
import type { EventConfig } from '../../../../lib/config'

export const dynamic = 'force-dynamic'

// Public, permanent link to the guest QR, branded with the event's own colors,
// fonts and logo (e.g. /e/fiesta-avn-2026/qr). Add ?formato=png for the bare
// QR image. Printable on A4.
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) return new Response('No encontrado', { status: 404 })

  const event = isLocalMode()
    ? await getEventBySlug(slug, 'activo')
    : (await getSupabaseServerClient().from('events').select('config').eq('slug', slug).eq('status', 'activo').maybeSingle()).data
  if (!event) return new Response('No encontrado', { status: 404 })

  const config = event.config as EventConfig
  const guestUrl = `${process.env.NEXT_PUBLIC_BASE_URL}/e/${slug}?mode=camera`
  // Netlify's CDN otherwise caches by path only and would serve the HTML for ?formato=png.
  const cache = { 'Cache-Control': 'public, max-age=300', 'Netlify-Vary': 'query=formato' }

  if (new URL(req.url).searchParams.get('formato') === 'png') {
    const png = await QRCode.toBuffer(guestUrl, { width: 1000, margin: 2, color: { dark: config.qrColor ?? '#000000', light: '#FFFFFF' } })
    return new Response(new Uint8Array(png), {
      headers: { 'Content-Type': 'image/png', 'Content-Disposition': `inline; filename="qr-${slug}.png"`, ...cache },
    })
  }

  const qrDataUrl = await QRCode.toDataURL(guestUrl, { width: 900, margin: 1, color: { dark: config.qrColor ?? '#000000', light: '#FFFFFF' } })
  return new Response(buildQrPage(config, qrDataUrl), {
    headers: { 'Content-Type': 'text/html; charset=utf-8', ...cache },
  })
}
