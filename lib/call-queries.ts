// Both operations resolve the review through the signed-in user's stored
// hiring session. An archived session keeps its calls until restored.
const target = `
  from workspace w
  cross join lateral jsonb_array_elements(w.hiring_state->'sessions') s
  cross join lateral jsonb_array_elements(s->'reviews') r
  left join recruiter_call_prep c on c.user_id=w.user_id and c.session_id=$2 and c.review_id=$3
  where s->>'id'=$2 and s->>'archived'='false' and r->>'id'=$3
`;
const source = `jsonb_build_object('jd',s->>'jd','criteria',s->'criteria','evidence',r->'evidence')`;

export const LOAD_CALL = `
  with workspace as (
    select user_id, hiring_state from recruiter_workspaces where user_id=$1
  )
  select ${source} as source, c.content || jsonb_build_object('revision',c.revision) as call
  ${target}
  limit 1
`;

// Lock only for the write, never while waiting for Gemini. Recheck membership
// and revision, and for a guide check that its input still matches the role.
export const SAVE_CALL = `
  with workspace as (
    select user_id, hiring_state from recruiter_workspaces where user_id=$1 for share
  )
  insert into recruiter_call_prep(user_id,session_id,review_id,revision,content)
  select w.user_id,$2,$3,$4::int+1,$5::jsonb
  ${target}
    and coalesce(c.revision,0)=$4 and ($6::jsonb is null or ${source}=$6::jsonb)
  limit 1
  on conflict(user_id,session_id,review_id) do update
    set revision=excluded.revision,content=excluded.content
    where recruiter_call_prep.revision=$4
  returning content || jsonb_build_object('revision',revision) as call
`;
