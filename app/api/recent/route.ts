import { NextRequest, NextResponse } from 'next/server'
import { fetchRecentPhotos } from '../../../lib/cloudinaryAdmin'

export const dynamic = 'force-dynamic'

const FOLDER_RE = /^[a-z0-9][a-z0-9-]{0,79}$/

export async function GET(req: NextRequest) {
  const folder = req.nextUrl.searchParams.get('folder') ?? ''
  if (!FOLDER_RE.test(folder)) {
    return NextResponse.json({ error: 'folder inválido' }, { status: 400 })
  }
  const n = Math.min(Math.max(Number(req.nextUrl.searchParams.get('n')) || 20, 1), 50)

  try {
    return NextResponse.json(await fetchRecentPhotos(folder, n))
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'error' }, { status: 502 })
  }
}
