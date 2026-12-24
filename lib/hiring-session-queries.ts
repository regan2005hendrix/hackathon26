// An account's legacy row is locked by the upsert itself. If another request
// migrated it first, the WHERE recheck leaves its state untouched.
export const SELECT_HIRING_WORKSPACE = `select hiring_state from recruiter_workspaces where user_id=$1`;

export const INITIALIZE_HIRING_WORKSPACE = `
  insert into recruiter_workspaces(user_id,hiring_state)
  values($1,'{"revision":0,"activeId":null,"sessions":[]}'::jsonb)
  on conflict(user_id) do update set
    hiring_state=case
      when recruiter_workspaces.jd <> '' or recruiter_workspaces.post <> ''
        or recruiter_workspaces.criteria <> '[]'::jsonb or recruiter_workspaces.reviews <> '[]'::jsonb
      then jsonb_build_object('revision',0,'activeId','previous','sessions',jsonb_build_array(jsonb_build_object(
        'id','previous','name','Previous session','archived',false,
        'jd',recruiter_workspaces.jd,'criteria',recruiter_workspaces.criteria,
        'post',recruiter_workspaces.post,'reviews',recruiter_workspaces.reviews,'draftNeedsRefresh',false
      )))
      else excluded.hiring_state end,
    jd='',criteria='[]'::jsonb,post='',reviews='[]'::jsonb
  where recruiter_workspaces.hiring_state is null
  returning hiring_state
`;

// Sessions live in JSON, so remove orphaned calls in the same statement as
// the workspace change. A stale save has no "saved" row and deletes nothing.
export const SAVE_HIRING_WORKSPACE = `
  with saved as (
    update recruiter_workspaces set hiring_state=$3::jsonb,updated_at=now()
    where user_id=$1 and hiring_state->>'revision'=$2
    returning user_id, hiring_state
  ), cleanup as (
    delete from recruiter_call_prep c
    where c.user_id=(select user_id from saved) and (c.session_id,c.review_id) not in (
      select s->>'id', r->>'id'
      from saved
      cross join lateral jsonb_array_elements(saved.hiring_state->'sessions') s
      cross join lateral jsonb_array_elements(s->'reviews') r
    )
  )
  select hiring_state->>'revision' as revision from saved
`;

export const SAVE_LEGACY_WORKSPACE = `
  insert into recruiter_workspaces(user_id,jd,criteria,post,reviews) values($1,$2,$3::jsonb,$4,$5::jsonb)
  on conflict(user_id) do update set jd=excluded.jd,criteria=excluded.criteria,post=excluded.post,reviews=excluded.reviews,updated_at=now()
  where recruiter_workspaces.hiring_state is null
  returning user_id
`;
