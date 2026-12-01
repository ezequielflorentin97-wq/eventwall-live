import QRCode from 'qrcode'
import { getSupabaseServerClient } from '../../../../lib/supabaseServer'
import { isLocalMode } from '../../../../lib/localMode'
import { getEventBySlug } from '../../../../lib/db/localStore'

export const dynamic = 'force-dynamic'

// Public, permanent link to the guest QR as a PNG (e.g. /e/fiesta-avn-2026/qr),
// so it can be shared, printed or embedded without going through the admin.
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) return new Response('No encontrado', { status: 404 })

  const event = isLocalMode()
    ? await getEventBySlug(slug, 'activo')
    : (await getSupabaseServerClient().from('events').select('config').eq('slug', slug).eq('status', 'activo').maybeSingle()).data
  if (!event) return new Response('No encontrado', { status: 404 })

  const config = event.config as { qrColor?: string } | null
  const guestUrl = `${process.env.NEXT_PUBLIC_BASE_URL}/e/${slug}?mode=camera`
  const png = await QRCode.toBuffer(guestUrl, {
    width: 1000,
    margin: 2,
    color: { dark: config?.qrColor ?? '#000000', light: '#FFFFFF' },
  })

  return new Response(new Uint8Array(png), {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=300',
      'Content-Disposition': `inline; filename="qr-${slug}.png"`,
    },
  })
}
