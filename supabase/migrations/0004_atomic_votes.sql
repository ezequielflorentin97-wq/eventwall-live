-- Votes used to be read-then-write from the API route, so simultaneous votes
-- on the same photo overwrote each other (60 concurrent votes counted as 3).
-- This does the increment inside Postgres in one atomic statement.
create or replace function increment_vote(p_slug text, p_photo text, p_delta int)
returns int
language plpgsql
as $$
declare
  v int;
begin
  insert into photo_votes (event_slug, photo_id, votes)
  values (p_slug, p_photo, greatest(0, p_delta))
  on conflict (event_slug, photo_id)
  do update set votes = greatest(0, photo_votes.votes + p_delta)
  returning votes into v;
  return v;
end;
$$;

-- Only the server (service role) may call it; guests go through /api/vote.
revoke execute on function increment_vote(text, text, int) from public, anon, authenticated;
grant execute on function increment_vote(text, text, int) to service_role;
