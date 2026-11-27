import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseServerClient } from '../../../lib/supabaseServer'
import { isLocalMode } from '../../../lib/localMode'
import { incrementVote, decrementVote } from '../../../lib/db/voteStore'
import { clampDecrement } from '../../../lib/voteMath'

// Prefers the atomic Postgres function (supabase/migrations/0004_atomic_votes.sql):
// read-then-write loses votes when several arrive at once. If the function
// isn't installed yet, falls back to the old read-then-write so nothing breaks.
async function bumpVote(folder: string, photoId: string, delta: 1 | -1): Promise<number> {
  const supabase = getSupabaseServerClient()
  const { data, error } = await supabase.rpc('increment_vote', { p_slug: folder, p_photo: photoId, p_delta: delta })
  if (!error && typeof data === 'number') return data

  const { data: existing } = await supabase
    .from('photo_votes')
    .select('votes')
    .eq('event_slug', folder)
    .eq('photo_id', photoId)
    .maybeSingle()
  const votes = delta === 1 ? (existing?.votes ?? 0) + 1 : clampDecrement(existing?.votes ?? 0)
  await supabase.from('photo_votes').upsert({ event_slug: folder, photo_id: photoId, votes })
  return votes
}

async function readIds(req: NextRequest) {
  const body = await req.json()
  return { folder: String(body.folder ?? ''), photoId: String(body.photoId ?? '') }
}

export async function POST(req: NextRequest) {
  const { folder, photoId } = await readIds(req)
  if (!folder || !photoId) {
    return NextResponse.json({ error: 'folder y photoId son requeridos' }, { status: 400 })
  }

  const votes = isLocalMode() ? await incrementVote(folder, photoId) : await bumpVote(folder, photoId, 1)
  return NextResponse.json({ votes })
}

export async function DELETE(req: NextRequest) {
  const { folder, photoId } = await readIds(req)
  if (!folder || !photoId) {
    return NextResponse.json({ error: 'folder y photoId son requeridos' }, { status: 400 })
  }

  const votes = isLocalMode() ? await decrementVote(folder, photoId) : await bumpVote(folder, photoId, -1)
  return NextResponse.json({ votes })
}
