'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, PhoneCall, Check, CheckCircle2, ChevronDown, Download, ExternalLink, FileText, Plus, Search, Sparkles, UploadCloud, UserRound, Users, WandSparkles, X } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { Criterion, Review, rankReviews } from '../../lib/screening';
import { getSession, signOut as authSignOut } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import RoleBuilder from './role-builder';
import { BulkShortlist } from './BulkShortlist';
import { reviewScope } from '../../lib/review-scope';
import { postingPlatforms, type PostingPlatform } from '../../lib/posting-platforms';
import { emptySession, MAX_SESSIONS, MAX_REVIEWS, MAX_REVIEW_CHARS, type HiringSession } from '../../lib/hiring-sessions';
import { useHiringWorkspace } from './use-hiring-workspace';
import { CallPrep, type CallHandle } from './CallPrep';
import { SessionManager } from './SessionManager';

const NO_CRITERIA: Criterion[] = [];
const NO_REVIEWS: Review[] = [];

type Tab = 'screening' | 'shortlist' | 'call' | 'post' | 'profile';
function downloadCsv(reviews: Review[]) {
  const rows = [['Name','File','Score','Evidence found','Unverified required criteria'],...reviews.map(r => [r.name,r.fileName,String(r.score),r.evidence.filter(e=>e.score>0).map(e=>e.criterion).join('; '),r.gaps.join('; ')])];
  const csv = rows.map(row => row.map(cell => `"${cell.replaceAll('"','""')}"`).join(',')).join('\n');
  const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([csv],{type:'text/csv'})); link.download = 'shortlist.csv'; link.click(); URL.revokeObjectURL(link.href);
}
export default function Home() {
  const router=useRouter();
  const [tab,setTab] = useState<Tab>('screening');
  const call = useRef<CallHandle>(null);
  const [callId,setCallId] = useState<string | null>(null);
  const [selected,setSelected] = useState<string | null>(null);
  const [busy,setBusy] = useState(false);
  const [progress,setProgress] = useState('');
  const [errors,setErrors] = useState<string[]>([]);
  const [newCriterion,setNewCriterion] = useState('');
  const [copied,setCopied] = useState(false);
  const [postView,setPostView] = useState<'preview'|'edit'>('preview');
  const [mobileMenu,setMobileMenu] = useState(false);
  const [mode,setMode] = useState<'unavailable'|'ai'>('unavailable');
  const [postError,setPostError] = useState<{id:string;message:string}|null>(null);
  const [handoffMessage,setHandoffMessage] = useState('');
  const [authUser,setAuthUser] = useState<{id:string;email:string}|null>(null);
  const [accountsReady,setAccountsReady] = useState(false);
  const [scope,setScope]=useState<string|null>(null);
  const input = useRef<HTMLInputElement>(null);
  const folderInput = useRef<HTMLInputElement>(null);
  const [batchSummary,setBatchSummary]=useState('');
  const [failedFiles,setFailedFiles]=useState<File[]>([]);
  const profileInput=useRef<HTMLInputElement>(null);
  const [profile,setProfile]=useState({name:'',image:'',email:''});
  const [profileStatus,setProfileStatus]=useState('');
  const [profileBusy,setProfileBusy]=useState(false);
  const workspace = useHiringWorkspace(authUser?.id ?? null);
  const activeId = workspace.state?.activeId ?? null;
  const session = workspace.state?.sessions.find(s => s.id === activeId && !s.archived);
  const jd = session?.jd ?? '';
  const criteria = session?.criteria ?? NO_CRITERIA;
  const reviews = session?.reviews ?? NO_REVIEWS;
  const post = session?.post ?? '';
  const draftNeedsRefresh = session?.draftNeedsRefresh ?? false;
  const readyForChanges = Boolean(session && !busy && !workspace.blocked);
  const inFlight = useRef(false);
  const [batchOwner,setBatchOwner] = useState<string|null>(null);
  const intakeOwnerName = workspace.state?.sessions.find(s => s.id === batchOwner)?.name ?? '';
  function patchSession(id: string|null, change: (previous: HiringSession) => HiringSession) {
    if (!id) return false;
    return workspace.update(previous => {
      const target = previous.sessions.find(s => s.id === id && !s.archived);
      if (!target) return previous;
      const next = change(target);
      if (next === target) return previous;
      return {...previous, sessions: previous.sessions.map(s => s.id === id ? next : s)};
    });
  }
  function setJd(value:string){
    if (readyForChanges) patchSession(activeId,s=>({...s,jd:value,draftNeedsRefresh:Boolean(s.post)}));
  }
  function setCriteria(value:Criterion[]|((previous:Criterion[])=>Criterion[])){
    if (readyForChanges) patchSession(activeId,s=>({...s,criteria:typeof value==='function'?value(s.criteria):value,draftNeedsRefresh:Boolean(s.post)}));
  }
  function setPost(value:string){
    if (readyForChanges) patchSession(activeId,s=>({...s,post:value}));
  }
  function setReviews(fn:(previous:Review[])=>Review[]){
    if (readyForChanges) patchSession(activeId,s=>({...s,reviews:fn(s.reviews)}));
  }
  function clearSessionView() {
    setCallId(null); setSelected(null); setNewCriterion(''); setPostView('preview'); setPostError(null);
    setHandoffMessage(''); setCopied(false);
    if(input.current)input.current.value='';
    if(folderInput.current)folderInput.current.value='';
  }
  function switchSession(id:string) {
    if (workspace.update(s => id!==s.activeId&&s.sessions.some(x=>x.id===id&&!x.archived)?{...s,activeId:id}:s)) clearSessionView();
  }
  function createSession(name:string) {
    const id=crypto.randomUUID();
    if(workspace.update(s=>s.sessions.length<MAX_SESSIONS?{...s,activeId:id,sessions:[...s.sessions,emptySession(id,name)]}:s)){
      clearSessionView(); navigate('screening');
    }
  }
  function archiveSession(id:string,archived:boolean) {
    if(archived&&inFlight.current)return;
    const changed=workspace.update(s=>{
      if(!s.sessions.some(x=>x.id===id&&x.archived!==archived))return s;
      const sessions=s.sessions.map(x=>x.id===id?{...x,archived}:x);
      return {...s,sessions,activeId:archived&&s.activeId===id?(sessions.find(x=>!x.archived)?.id??null):s.activeId??(!archived?id:null)};
    });
    if(changed&&(activeId===id||activeId===null))clearSessionView();
  }
  function deleteSession(id:string) {
    if(inFlight.current)return;
    const changed=workspace.update(s=>{
      if(!s.sessions.some(x=>x.id===id))return s;
      const sessions=s.sessions.filter(x=>x.id!==id);
      return {...s,sessions,activeId:s.activeId===id?(sessions.find(x=>!x.archived)?.id??null):s.activeId};
    });
    if(changed&&id===activeId)clearSessionView();
  }
  const ranked = useMemo(()=>rankReviews(reviews),[reviews]);
  const current = reviews.find(r=>r.id===selected);
  const shortlisted = reviews.filter(r=>r.status==='shortlisted');
  const currentRanked = useMemo(()=>scope ? ranked.filter(r=>r.roleScope===scope) : [],[ranked,scope]);
  const oldReviewCount=ranked.length-currentRanked.length;
  useEffect(()=>{
    let cancelled=false;
    setScope(null);
    if(jd.trim()&&criteria.length) void reviewScope(jd,criteria).then(value=>{if(!cancelled)setScope(value);}).catch(()=>{});
    return ()=>{cancelled=true;};
  },[jd,criteria]);
  function applyRole(result: {description:string;criteria:Criterion[]}){
    if(!readyForChanges)return;
    patchSession(activeId,s=>({...s,jd:result.description,criteria:result.criteria,draftNeedsRefresh:Boolean(s.post)}));
  }
  function updateShortlist(ids:string[], status:Review['status']){
    if(!ids.length||!readyForChanges)return;
    const chosen=new Set(ids);
    setReviews(previous=>previous.map(review=>chosen.has(review.id)&&
      (status==='review'||(scope!==null&&review.roleScope===scope))
      ? {...review,status} : review));
  }
  function afterCallSave(action: () => void) {
    if (!call.current) { action(); return; }
    void call.current.leave().then(ok => { if (ok) action(); });
  }
  function navigate(next: Tab, candidateId?: string) {
    afterCallSave(() => {
      if (next === 'call') setCallId(candidateId ?? callId ?? current?.id ?? null);
      setTab(next);
      setMobileMenu(false);
      window.scrollTo({top:0,behavior:'smooth'});
    });
  }
  const callCandidate = reviews.find(r => r.id === callId) ?? ranked.find(r => r.status === 'shortlisted') ?? ranked[0];
  // Keep the open call on the same candidate as new batch results come in.
  useEffect(() => {
    if (tab === 'call' && callCandidate && !callId) setCallId(callCandidate.id);
  }, [tab, callCandidate, callId]);
  useEffect(()=>{fetch('/api/profile').then(r=>r.json()).then(data=>{if(data.email)setProfile({name:data.name||'',image:data.image||'',email:data.email});}).catch(()=>setProfileStatus('Could not load profile.'));},[]);
  async function saveProfile(){setProfileBusy(true);setProfileStatus('Saving…');try{const response=await fetch('/api/profile',{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({name:profile.name})});const data=await response.json();setProfileStatus(response.ok?'Profile saved.':data.error||'Could not save profile.');}catch{setProfileStatus('Could not save profile.');}finally{setProfileBusy(false);}}
  async function uploadProfile(file:File|undefined){if(!file)return;setProfileBusy(true);setProfileStatus('Uploading photo…');try{const body=new FormData();body.append('image',file);const response=await fetch('/api/profile',{method:'POST',body});const data=await response.json();if(!response.ok)throw new Error(data.error||'Upload failed.');setProfile(previous=>({...previous,image:data.image}));setProfileStatus('Photo saved.');}catch(error){setProfileStatus(error instanceof Error?error.message:'Upload failed.');}finally{setProfileBusy(false);}}
  useEffect(()=>{fetch('/api/status').then(r=>r.json()).then(data=>{setMode(data.mode==='ai'?'ai':'unavailable');setAccountsReady(data.accounts===true);}).catch(()=>{});},[]);
  useEffect(()=>{if(!accountsReady)return;let ignore=false;getSession().then(session=>{if(ignore)return;if(session?.user?.id){setAuthUser({id:session.user.id,email:session.user.email||''});}else router.replace('/login');});return ()=>{ignore=true;};},[accountsReady,router]);
  async function signOut(){if(workspace.state&&!(await workspace.flush()))return;await authSignOut({redirect:false});router.replace('/login');}
  function updateCriterion(id:string,patch:Partial<Criterion>){setCriteria(items=>items.map(c=>c.id===id?{...c,...patch}:c));}
  function addCriterion(){if(!readyForChanges)return;const label=newCriterion.trim();if(!label || criteria.length>=12)return;setCriteria([...criteria,{id:crypto.randomUUID(),label,required:false,weight:1}]);setNewCriterion('');}
  async function handleFiles(files: FileList | File[] | null){
    if(!files?.length||!readyForChanges||inFlight.current||!activeId||!criteria.length)return;
    const ownerId = activeId;
    const all=Array.from(files);
    const capacity=Math.max(0,MAX_REVIEWS-(workspace.state?.sessions.reduce((sum,s)=>sum+s.reviews.length,0)??0));
    setBatchOwner(ownerId);
    const batch=all.slice(0,Math.min(200,capacity));
    if(!batch.length){setErrors(['Your account has reached its 500-review limit across sessions. Export what you need and delete an older session to free space.']);setBatchSummary('');setFailedFiles([]);return;}
    const initialErrors:string[]=[];
    if(all.length>200)initialErrors.push(`Selected ${all.length} files. Only the first 200 were queued; select the rest in another batch.`);
    if(all.length>capacity)initialErrors.push(`This workspace has room for ${capacity} more candidates. Extra files were not queued.`);
    inFlight.current=true;setBusy(true);setErrors(initialErrors);setBatchSummary('');setFailedFiles([]);setTab('screening');
    const batchScope=await reviewScope(jd,criteria).catch(()=>undefined);
    let cursor=0,completed=0,succeeded=0,failed=0;const retryFiles:File[]=[];
    const worker=async()=>{
      while(cursor<batch.length){
        const file=batch[cursor++];
        try{
          if(!/\.(pdf|docx)$/i.test(file.name))throw new Error('Only PDF and DOCX files are supported.');
          if(file.size>4*1024*1024)throw new Error('File exceeds the 4 MB limit.');
          const body=new FormData();body.append('file',file);body.append('criteria',JSON.stringify(criteria));
          const response=await fetch('/api/analyze',{method:'POST',body});
          const data=await response.json().catch(()=>({error:`Upload failed (${response.status}).`}));
          if(!response.ok)throw new Error(data.error||'Analysis failed.');
          let added = false, show = false;
          workspace.update(previous=>{
            const target = previous.sessions.find(s=>s.id===ownerId&&!s.archived);
            if(!target)return previous;
            const sessions=previous.sessions.map(s=>s.id===ownerId?{...s,reviews:[{...data.review,roleScope:batchScope},...s.reviews]}:s);
            if(sessions.reduce((sum,s)=>sum+s.reviews.length,0)>MAX_REVIEWS||JSON.stringify(sessions.flatMap(s=>s.reviews)).length>MAX_REVIEW_CHARS)return previous;
            added=true; show=previous.activeId===ownerId;
            return {...previous,sessions};
          });
          if(!added)throw new Error('Could not save this review. Check the account storage limit or reload if another tab made changes.');
          if(show)setSelected(previous=>previous||data.review.id);
          succeeded++;
        }catch(error){failed++;retryFiles.push(file);setErrors(previous=>[...previous,`${file.name}: ${error instanceof Error?error.message:'Analysis failed.'}`]);}
        completed++;setProgress(`Processed ${completed} of ${batch.length} · ${succeeded} analyzed · ${failed} failed`);
      }
    };
    await Promise.all(Array.from({length:Math.min(2,batch.length)},()=>worker()));
    setBatchSummary(`${succeeded} of ${batch.length} resumes analyzed. ${failed?`${failed} need attention.`:'All files completed.'}`);
    setFailedFiles(retryFiles);
    inFlight.current=false;setBusy(false);setProgress('');
    if(input.current)input.current.value='';if(folderInput.current)folderInput.current.value='';
  }
  function toggleShortlist(id:string){setReviews(items=>items.map(r=>r.id===id?{...r,status:r.status==='shortlisted'?'review':'shortlisted'}:r));}
  async function generatePost(){
    if(!readyForChanges||!activeId||inFlight.current)return;
    const ownerId=activeId;
    setPostError(null);inFlight.current=true;setBusy(true);
    try{
      const response=await fetch('/api/post',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jd})});
      const data=await response.json();
      if(!response.ok)throw new Error(data.error||'Generation failed');
      patchSession(ownerId,s=>({...s,post:data.post,draftNeedsRefresh:s.jd!==jd}));
    }catch(error){setPostError({id:ownerId,message:error instanceof Error?error.message:'Generation failed'});}
    finally{inFlight.current=false;setBusy(false);}
  }
  async function openPlatform(platform: PostingPlatform){
    window.open(platform.url,'_blank','noopener,noreferrer');
    if(draftNeedsRefresh||!post.trim()){
      setHandoffMessage(`Open ${platform.name} to post manually. Generate a current draft here to copy it first.`);
      return;
    }
    try{
      await navigator.clipboard.writeText(post);
      setHandoffMessage(`Posting copied. Paste it into ${platform.name} and submit there.`);
    }catch{
      setHandoffMessage(`Could not copy automatically. Copy the draft manually before posting on ${platform.name}.`);
    }
  }
  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><span className="brand-mark"><Sparkles size={19}/></span><span>shortlist<span className="brand-light">studio</span></span></div>
      <div className="workspace-label">WORKSPACE</div>
      <button className="mobile-nav-trigger" aria-expanded={mobileMenu} aria-controls="mobile-navigation" onClick={()=>setMobileMenu(!mobileMenu)}><span>{tab==='screening'?'Candidate screening':tab==='shortlist'?`Shortlist (${shortlisted.length})`:tab==='call'?'Call prep':tab==='post'?'Job posting':'Profile'}</span><ChevronDown size={18} className={mobileMenu?'chevron-open':''}/></button>
      <nav id="mobile-navigation" className={mobileMenu?'nav-open':''} aria-label="Main navigation">
        <button className={tab==='screening'?'nav-item active':'nav-item'} onClick={()=>navigate('screening')}><Users size={18}/> Candidate screening {reviews.length>0&&<span className="nav-count">{reviews.length}</span>}</button>
        <button className={tab==='shortlist'?'nav-item active':'nav-item'} onClick={()=>navigate('shortlist')}><CheckCircle2 size={18}/> Shortlist <span className="nav-count">{shortlisted.length}</span></button>
        <button className={tab==='call'?'nav-item active':'nav-item'} onClick={()=>navigate('call')}><PhoneCall size={18}/> Call prep</button>
        <button className={tab==='post'?'nav-item active':'nav-item'} onClick={()=>navigate('post')}><FileText size={18}/> Job posting</button>
        <button className={tab==='profile'?'nav-item active':'nav-item'} onClick={()=>navigate('profile')}><UserRound size={18}/> Profile</button>
      </nav>
      <div className="sidebar-bottom"><div className="tip"><div className="tip-icon"><Sparkles size={17}/></div><strong>Human first hiring</strong><p>Every recommendation stays in your hands.</p></div><div className="sidebar-foot">{mode==='ai'?'AI connected':'AI unavailable'} · Recruiter workspace</div></div>
    </aside>
    <main className="main">
    {tab!=='profile'&&<div className="session-shell">
      {workspace.state&&<SessionManager state={workspace.state} busy={busy} blocked={workspace.blocked} batchName={intakeOwnerName} onSwitch={id=>afterCallSave(()=>switchSession(id))} onCreate={name=>afterCallSave(()=>createSession(name))} onArchive={(id,value)=>afterCallSave(()=>archiveSession(id,value))} onDelete={id=>afterCallSave(()=>deleteSession(id))}/>}
      <div className="session-save"><p role="status">{workspace.status||'Loading hiring sessions…'}</p>
      {workspace.failed&&<button className="outline-btn" type="button" onClick={()=>workspace.state?void workspace.flush():workspace.retryLoad()}>Retry {workspace.state?'save':'loading'}</button>}
      {workspace.blocked&&<button className="outline-btn" type="button" onClick={()=>window.location.reload()}>Reload workspace</button>}</div>
      {workspace.state&&!session&&<section className="panel session-empty"><h2>No active hiring session</h2><p>Create a new session or restore an archived one to start screening.</p></section>}
    </div>}
    {tab==='call' && session && (
      <CallPrep key={JSON.stringify([session.id,callCandidate?.id])}
        ref={call} session={session} review={callCandidate} ranked={ranked} scope={scope}
        blocked={workspace.blocked} flushWorkspace={workspace.flush}
        onChoose={id=>afterCallSave(()=>setCallId(id))} onScreen={()=>navigate('screening')} />
    )}
    {tab==='profile'&&<div className="page-content profile-page"><div className="page-title"><div><h1>Your profile</h1><p>Update the name and photo shown in your workspace.</p></div></div><section className="panel profile-panel"><div className="profile-photo-row"><div className="profile-photo">{profile.image?<img src={profile.image} alt="Your profile"/>:<UserRound size={32}/>}</div><div><strong>Profile photo</strong><p>JPG, PNG, or WebP · up to 2 MB</p><input ref={profileInput} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={event=>uploadProfile(event.target.files?.[0])}/><button className="outline-btn" onClick={()=>profileInput.current?.click()} disabled={profileBusy}>Change photo</button></div></div><label className="profile-field">Name<input value={profile.name} onChange={event=>setProfile(previous=>({...previous,name:event.target.value}))} placeholder="Your name" maxLength={80}/></label><label className="profile-field">Email<input value={profile.email||authUser?.email||''} readOnly/></label><div className="profile-actions"><button className="primary-btn" onClick={saveProfile} disabled={profileBusy||profile.name.trim().length<2}>Save profile</button><button className="outline-btn" onClick={signOut}>Sign out</button></div><p role="status" className="profile-status">{profileStatus}</p></section></div>}
    {tab==='screening'&&session&&<div className="page-content"><div className="page-title"><div><div className="eyebrow">CANDIDATE SCREENING</div><h1>Find your next <em>great fit.</em></h1><p>Define what matters, add resumes, and review the evidence.</p></div>{shortlisted.length>0&&<button className="outline-btn" onClick={()=>downloadCsv(shortlisted)}><Download size={16}/> Export shortlist ({shortlisted.length})</button>}</div><div className="screen-grid"><section className="panel setup-panel"><div className="panel-heading"><span className="step-badge">1</span><div><h2>Define the role</h2><p>Start with a job description, then adjust the screening criteria.</p></div></div><RoleBuilder key={activeId} description={jd} onApply={applyRole} disabled={!readyForChanges}/><label className="field-label" htmlFor="jd">JOB DESCRIPTION</label><textarea id="jd" className="jd-input" maxLength={12000} readOnly={!readyForChanges} value={jd} onChange={e=>setJd(e.target.value)} placeholder="Paste a job description here..."/><div className="criteria-heading"><span className="field-label">SCREENING CRITERIA</span><span className="muted-small">{criteria.length}/12</span></div><div className="criteria-list">{criteria.map(c=><div className="criterion" key={c.id}><div className="criterion-main"><span className="criterion-dot"/><span>{c.label}</span></div><button className={c.required?'mini-pill required':'mini-pill'} disabled={!readyForChanges} onClick={()=>updateCriterion(c.id,{required:!c.required,weight:c.required?1:2})}>{c.required?'Required':'Preferred'}</button><button className="icon-btn" aria-label={`Remove ${c.label}`} disabled={!readyForChanges} onClick={()=>setCriteria(criteria.filter(x=>x.id!==c.id))}><X size={15}/></button></div>)}</div><div className="add-row"><input aria-label="New criterion" maxLength={80} disabled={!readyForChanges} value={newCriterion} onChange={e=>setNewCriterion(e.target.value)} onKeyDown={e=>e.key==='Enter'&&addCriterion()} placeholder="Add a criterion..."/><button aria-label="Add criterion" disabled={!readyForChanges} onClick={addCriterion}><Plus size={18}/></button></div></section><section className="panel upload-panel"><div className="panel-heading"><span className="step-badge">2</span><div><h2>Add resumes</h2><p>Each file is analyzed separately. One unreadable file will not stop the batch.</p></div></div><input ref={input} type="file" accept=".pdf,.docx" multiple hidden onChange={e=>handleFiles(e.target.files)}/><input ref={element=>{folderInput.current=element;if(element)element.setAttribute('webkitdirectory','');}} type="file" multiple hidden onChange={e=>handleFiles(e.target.files)}/><div className="dropzone"><span className="upload-icon"><UploadCloud size={27}/></span><strong>{busy?'Analyzing your queue…':'Add PDF or DOCX resumes'}</strong><span>Up to 200 files per selection · 4 MB per file · 500 saved reviews across sessions</span><div className="upload-choices"><button onClick={()=>input.current?.click()} disabled={!readyForChanges||!criteria.length}>Choose files</button><button onClick={()=>folderInput.current?.click()} disabled={!readyForChanges||!criteria.length}>Choose folder</button></div><small>{busy?'Keep this tab open until processing finishes.':'Select many files at once. The app analyzes them automatically, two at a time.'}</small></div>{batchOwner===activeId&&batchSummary&&<p className="batch-summary" role="status">{batchSummary}</p>}{batchOwner===activeId&&progress&&<div className="progress" role="status"><span className="spinner"/>{progress}</div>}{batchOwner===activeId&&errors.length>0&&<div className="error-box" role="alert"><strong>Some files need attention</strong>{errors.slice(0,20).map((e,i)=><p key={i}>{e}</p>)}{errors.length>20&&<p>{errors.length-20} more files need attention.</p>}</div>}{batchOwner===activeId&&failedFiles.length>0&&<button className="outline-btn retry-files" onClick={()=>handleFiles(failedFiles)} disabled={busy}>Retry failed files ({failedFiles.length})</button>}</section></div>{reviews.length>0&&<section className="results"><div className="results-head"><div><span className="eyebrow">REVIEW RESULTS</span><h2>Candidate shortlist</h2><p>{reviews.length} candidates reviewed · {shortlisted.length} shortlisted</p></div><div className="results-tools"><span className="disclaimer">Based on resume evidence</span><BulkShortlist key={activeId+':'+(scope??'no-role')} ranked={currentRanked} existingShortlistedCount={shortlisted.length} onConfirm={ids=>updateShortlist(ids,'shortlisted')} onUndo={ids=>updateShortlist(ids,'review')} disabled={!readyForChanges||!currentRanked.length}/></div></div>{oldReviewCount>0&&<p className="review-scope-notice">Bulk selection only includes résumés reviewed with this role and criteria. Earlier reviews stay below for manual review.</p>}<div className="results-layout"><div className="candidate-list">{ranked.map((r,i)=><button key={r.id} className={current?.id===r.id?'candidate-card selected':'candidate-card'} onClick={()=>setSelected(r.id)}><span className="rank">{String(i+1).padStart(2,'0')}</span><span className="candidate-avatar">{r.name.split(' ').slice(0,2).map(x=>x[0]).join('').toUpperCase()}</span><span className="candidate-info"><strong>{r.name}</strong><small>{r.fileName}</small><span>{r.summary}</span></span><span className="candidate-right"><b>{r.score}<small>%</small></b>{r.status==='shortlisted'&&<small className="shortlisted-label"><Check size={12}/> Shortlisted</small>}</span></button>)}</div>{current&&<div className="detail-panel"><div className="detail-top"><span className="eyebrow">CANDIDATE REVIEW</span><button className="icon-btn" aria-label="Close details" onClick={()=>setSelected(null)}><X size={18}/></button></div><div className="detail-title"><span className="detail-avatar">{current.name.split(' ').slice(0,2).map(x=>x[0]).join('').toUpperCase()}</span><div><h3>{current.name}</h3><p>{current.fileName}</p></div></div><div className="score-band"><div><span>RUBRIC MATCH</span><strong>{current.score}%</strong></div><p>Evidence coverage for your selected criteria. Verify depth and context in conversation.</p></div><h4>Evidence by criterion</h4><div className="evidence-list">{current.evidence.map((e,i)=><div className="evidence" key={i}><div><span className={e.score?'evidence-mark yes':'evidence-mark'}>{e.score?<Check size={13}/>:<Search size={12}/>}</span><strong>{e.criterion}</strong><small>{e.score?'Found':'Unverified'}</small></div><p>{e.excerpt?`“${e.excerpt}”`:e.note}</p></div>)}</div>{current.gaps.length>0&&<div className="gap-box"><strong>Clarify in conversation</strong><p>No clear resume evidence for {current.gaps.join(', ')}.</p></div>}<button className={current.status==='shortlisted'?'shortlist-btn added':'shortlist-btn'} disabled={!readyForChanges} onClick={()=>toggleShortlist(current.id)}>{current.status==='shortlisted'?<><Check size={16}/> Added to shortlist</>:<><Plus size={16}/> Add to shortlist</>}</button>
      <button className="outline-btn prep-entry full" onClick={()=>navigate('call',current.id)}><PhoneCall size={16}/> Prepare call</button>
      </div>}</div></section>}</div>}
    {tab==='shortlist'&&session&&<div className="page-content"><div className="page-title"><div><div className="eyebrow">YOUR DECISIONS</div><h1>Your <em>shortlist.</em></h1><p>{shortlisted.length} {shortlisted.length===1?'candidate':'candidates'} selected for the next conversation.</p></div>{shortlisted.length>0&&<button className="outline-btn" onClick={()=>downloadCsv(shortlisted)}><Download size={16}/> Export CSV</button>}</div>{shortlisted.length===0?<div className="shortlist-empty"><CheckCircle2 size={34}/><h2>No one shortlisted yet</h2><p>Review candidates and add the people you want to speak with.</p><button className="primary-btn" onClick={()=>navigate('screening')}>Review candidates <ArrowRight size={16}/></button></div>:<div className="shortlist-grid">{rankReviews(shortlisted).map(r=><article className="shortlist-card" key={r.id}><div className="shortlist-card-top"><span className="detail-avatar">{r.name.split(' ').slice(0,2).map(x=>x[0]).join('').toUpperCase()}</span><span><h2>{r.name}</h2><small>{r.fileName}</small></span><b>{r.score}%</b></div><p>{r.summary}</p><div className="shortlist-actions">
      <button className="outline-btn prep-entry" onClick={()=>navigate('call',r.id)}><PhoneCall size={16}/> Prepare call</button>
      <button className="outline-btn" onClick={()=>setSelected(selected===r.id?null:r.id)}>{selected===r.id?'Hide review':'View review'} <ChevronDown size={15}/></button><button className="remove-btn" disabled={!readyForChanges} onClick={()=>toggleShortlist(r.id)}>Remove</button></div>{selected===r.id&&<div className="shortlist-review"><strong>Evidence by criterion</strong>{r.evidence.map((e,i)=><div key={i}><span>{e.criterion} · {e.score?'Found':'Unverified'}</span><p>{e.excerpt||e.note}</p></div>)}</div>}</article>)}</div>}</div>}
    {tab==='post'&&session&&<div className="page-content"><div className="page-title"><div><div className="eyebrow">JOB POSTING STUDIO</div><h1>Share the role <em>beautifully.</em></h1><p>Draft a clear posting, then choose where it belongs.</p></div></div><div className="post-grid"><section className="panel"><div className="panel-heading"><span className="step-badge">1</span><div><h2>Your job description</h2><p>Edit the source before generating your post.</p></div></div><RoleBuilder key={activeId} description={jd} onApply={applyRole} disabled={!readyForChanges}/><textarea className="jd-input post-jd" aria-label="Job description for post" maxLength={12000} readOnly={!readyForChanges} value={jd} onChange={e=>setJd(e.target.value)}/><button className="primary-btn full" onClick={generatePost} disabled={!jd.trim()||!readyForChanges}><WandSparkles size={17}/> {busy?"Generating...":"Generate posting"}</button>{postError?.id===activeId&&<p className="post-error" role="alert">{postError.message}</p>}</section><section className="panel"><div className="panel-heading"><span className="step-badge">2</span><div><h2>Ready to publish</h2><p>Review and edit every word before you share it.</p></div></div>{post?<><div className="post-view-tabs" role="tablist" aria-label="Posting view"><button role="tab" aria-selected={postView==='preview'} className={postView==='preview'?'active':''} onClick={()=>setPostView('preview')}>Preview</button><button role="tab" aria-selected={postView==='edit'} className={postView==='edit'?'active':''} onClick={()=>setPostView('edit')}>Edit text</button></div>{postView==='preview'?<div className="post-preview"><ReactMarkdown>{post}</ReactMarkdown></div>:<textarea className="post-output" aria-label="Editable job posting" maxLength={20000} readOnly={!readyForChanges} value={post} onChange={e=>setPost(e.target.value)}/>}<>{draftNeedsRefresh&&<p className="review-scope-notice" role="status">The role changed. Regenerate the posting before copying it.</p>}<button className="outline-btn full" disabled={draftNeedsRefresh} onClick={async()=>{await navigator.clipboard.writeText(post);setCopied(true);setTimeout(()=>setCopied(false),2000)}}>{copied?<Check size={16}/>:<FileText size={16}/>} {copied?'Copied':'Copy posting'}</button></></>:<div className="empty-post"><FileText size={32}/><strong>Your posting appears here</strong><p>Generate a first draft from the description, then make it your own.</p></div>}</section></div><div className="platform-section"><div><span className="eyebrow">DISTRIBUTION GUIDE</span><h2>Where to share it</h2><p>Open an employer site to post manually. If you have a current draft, we’ll copy it for you. Nothing is published from this app.</p></div><div className="platform-grid">{postingPlatforms(jd).map(channel=><div key={channel.name}><span className={`platform-letter ${channel.color}`}>{channel.mark}</span><strong>{channel.name}</strong><p>{channel.reason}</p><button className="platform-action" onClick={()=>openPlatform(channel)}>{post.trim()&&!draftNeedsRefresh?'Copy & open employer site':'Open employer site'} <ExternalLink size={13}/></button></div>)}</div><p className="handoff-note" role="status">{handoffMessage||"A recruiter must review and submit on the platform. Direct posting requires that platform’s approved integration."}</p></div></div>}
    </main></div>;
}
