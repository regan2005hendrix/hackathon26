'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, BriefcaseBusiness, Check, CheckCircle2, ChevronDown, ChevronRight, Download, ExternalLink, FileText, LayoutDashboard, Plus, Search, Sparkles, UploadCloud, UserRound, Users, WandSparkles, X } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { Criterion, Review, rankReviews } from '../../lib/screening';
import { getSession, signOut as authSignOut } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import RoleBuilder from './role-builder';
import { BulkShortlist } from './BulkShortlist';
import { reviewScope } from '../../lib/review-scope';

type Tab = 'screening' | 'shortlist' | 'post' | 'profile';
function suggestPlatforms(jd: string) {
  const india = /\bindia\b|\bremote,? india\b|\bbengaluru\b|\bmumbai\b|\bdelhi\b/i.test(jd);
  const startup = /startup|early.stage|founding/i.test(jd);
  const design = /design|figma|ux|research/i.test(jd) && !/engineer|developer/i.test(jd);
  const tech = /engineer|developer|software|data|frontend|backend/i.test(jd);
  const channels = [{ name:'LinkedIn',mark:'in',color:'blue',reason:'Broad professional reach and useful targeting by role and location.' }];
  if (india) channels.push({ name:'Naukri',mark:'N',color:'orange',reason:'Strong reach for India-based applicants searching by role and skills.' });
  if (design) channels.push({ name:'Dribbble',mark:'D',color:'violet',reason:'Relevant community for visual and product design talent.' });
  else if (startup || tech) channels.push({ name:'Wellfound',mark:'W',color:'violet',reason:'Useful for startup-minded technical candidates and smaller teams.' });
  else channels.push({ name:'Indeed',mark:'I',color:'violet',reason:'Broad reach for general and specialist roles across locations.' });
  if (channels.length < 3) channels.push({ name:'Indeed',mark:'I',color:'orange',reason:'Broad reach across roles and locations.' });
  return channels;
}
function platformUrl(name: string) {
  const urls: Record<string,string> = { LinkedIn:'https://www.linkedin.com/talent/post-a-job', Naukri:'https://recruit.naukri.com/', Wellfound:'https://wellfound.com/recruit/overview', Indeed:'https://employers.indeed.com/', Dribbble:'https://dribbble.com/jobs/new' };
  return urls[name] || 'https://www.linkedin.com/talent/post-a-job';
}
function downloadCsv(reviews: Review[]) {
  const rows = [['Name','File','Score','Evidence found','Unverified required criteria'],...reviews.map(r => [r.name,r.fileName,String(r.score),r.evidence.filter(e=>e.score>0).map(e=>e.criterion).join('; '),r.gaps.join('; ')])];
  const csv = rows.map(row => row.map(cell => `"${cell.replaceAll('"','""')}"`).join(',')).join('\n');
  const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([csv],{type:'text/csv'})); link.download = 'shortlist.csv'; link.click(); URL.revokeObjectURL(link.href);
}
export default function Home() {
  const router=useRouter();
  const [tab,setTab] = useState<Tab>('screening');
  const [jd,setJd] = useState('');
  const [criteria,setCriteria] = useState<Criterion[]>([]);
  const [reviews,setReviews] = useState<Review[]>([]);
  const [selected,setSelected] = useState<string | null>(null);
  const [busy,setBusy] = useState(false);
  const [progress,setProgress] = useState('');
  const [errors,setErrors] = useState<string[]>([]);
  const [newCriterion,setNewCriterion] = useState('');
  const [post,setPost] = useState('');
  const [copied,setCopied] = useState(false);
  const [postView,setPostView] = useState<'preview'|'edit'>('preview');
  const [mobileMenu,setMobileMenu] = useState(false);
  const [mode,setMode] = useState<'unavailable'|'ai'>('unavailable');
  const [postError,setPostError] = useState('');
  const [handoffMessage,setHandoffMessage] = useState('');
  const [authUser,setAuthUser] = useState<{id:string;email:string}|null>(null);
  const [authEmail,setAuthEmail] = useState('');
  const [authPassword,setAuthPassword] = useState('');
  const [accountsReady,setAccountsReady] = useState(false);
  const [emailReady,setEmailReady] = useState(false);
  const [authFlow,setAuthFlow] = useState<'default'|'forgot'|'reset'>('default');
  const [resetToken,setResetToken] = useState('');
  const [authStatus,setAuthStatus] = useState('');
  const [workspaceLoaded,setWorkspaceLoaded] = useState(false);
  const [saveStatus,setSaveStatus] = useState('');
  const [scope,setScope]=useState<string|null>(null);
  const [draftNeedsRefresh,setDraftNeedsRefresh]=useState(false);
  const readyForChanges=!busy&&(!accountsReady||workspaceLoaded);
  const saveQueue=useRef<Promise<void>>(Promise.resolve());
  const saveRevision=useRef(0);
  const input = useRef<HTMLInputElement>(null);
  const folderInput = useRef<HTMLInputElement>(null);
  const [batchSummary,setBatchSummary]=useState('');
  const [failedFiles,setFailedFiles]=useState<File[]>([]);
  const profileInput=useRef<HTMLInputElement>(null);
  const [profile,setProfile]=useState({name:'',image:'',email:''});
  const [profileStatus,setProfileStatus]=useState('');
  const [profileBusy,setProfileBusy]=useState(false);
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
    setJd(result.description);setCriteria(result.criteria);setErrors([]);
    if(post)setDraftNeedsRefresh(true);
  }
  function updateShortlist(ids:string[], status:Review['status']){
    if(!ids.length||busy)return;
    const chosen=new Set(ids);
    setReviews(previous=>previous.map(review=>chosen.has(review.id)&&
      (status==='review'||(scope!==null&&review.roleScope===scope))
      ? {...review,status} : review));
  }
  function navigate(next: Tab){setTab(next);setMobileMenu(false);window.scrollTo({top:0,behavior:'smooth'});}
  useEffect(()=>{fetch('/api/profile').then(r=>r.json()).then(data=>{if(data.email)setProfile({name:data.name||'',image:data.image||'',email:data.email});}).catch(()=>setProfileStatus('Could not load profile.'));},[]);
  async function saveProfile(){setProfileBusy(true);setProfileStatus('Saving…');try{const response=await fetch('/api/profile',{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({name:profile.name})});const data=await response.json();setProfileStatus(response.ok?'Profile saved.':data.error||'Could not save profile.');}catch{setProfileStatus('Could not save profile.');}finally{setProfileBusy(false);}}
  async function uploadProfile(file:File|undefined){if(!file)return;setProfileBusy(true);setProfileStatus('Uploading photo…');try{const body=new FormData();body.append('image',file);const response=await fetch('/api/profile',{method:'POST',body});const data=await response.json();if(!response.ok)throw new Error(data.error||'Upload failed.');setProfile(previous=>({...previous,image:data.image}));setProfileStatus('Photo saved.');}catch(error){setProfileStatus(error instanceof Error?error.message:'Upload failed.');}finally{setProfileBusy(false);}}
  useEffect(()=>{fetch('/api/status').then(r=>r.json()).then(data=>{setMode(data.mode==='ai'?'ai':'unavailable');setAccountsReady(data.accounts===true);setEmailReady(data.emailEnabled===true);}).catch(()=>{});},[]);
  useEffect(()=>{if(!accountsReady)return;getSession().then(session=>{if(session?.user?.id){setAuthUser({id:session.user.id,email:session.user.email||''});loadWorkspace();}else router.replace('/login');});},[accountsReady]);
  async function loadWorkspace(){
    const response=await fetch('/api/workspace');
    if(!response.ok){setAuthStatus('Could not load your workspace.');return;}
    const data=await response.json();
    if(data.workspace){setJd(data.workspace.jd);setCriteria(data.workspace.criteria);setPost(typeof data.workspace.post==='string'?data.workspace.post:'');setReviews(data.workspace.reviews);}
    setWorkspaceLoaded(true);setSaveStatus('Saved to your account');
  }
  useEffect(()=>{
    if(!accountsReady||!authUser||!workspaceLoaded)return;
    const revision=++saveRevision.current;
    setSaveStatus('Saving…');
    const timer=setTimeout(()=>{
      const body=JSON.stringify({jd,criteria,post,reviews});
      saveQueue.current=saveQueue.current.then(async()=>{
        try{const response=await fetch('/api/workspace',{method:'PUT',headers:{'content-type':'application/json'},body});if(revision===saveRevision.current)setSaveStatus(response.ok?'Saved to your account':'Save failed. Please retry.');}
        catch{if(revision===saveRevision.current)setSaveStatus('Save failed. Please retry.');}
      });
    },800);
    return ()=>clearTimeout(timer);
  },[accountsReady,authUser,workspaceLoaded,jd,criteria,post,reviews]);
  async function signOut(){await authSignOut({redirect:false});router.replace('/login');}
  function updateCriterion(id:string,patch:Partial<Criterion>){setCriteria(items=>items.map(c=>c.id===id?{...c,...patch}:c));}
  function addCriterion(){const label=newCriterion.trim();if(!label || criteria.length>=12)return;setCriteria([...criteria,{id:crypto.randomUUID(),label,required:false,weight:1}]);setNewCriterion('');}
  async function handleFiles(files: FileList | File[] | null){
    if(!files?.length||busy)return;
    const all=Array.from(files);
    const capacity=Math.max(0,500-reviews.length);
    const batch=all.slice(0,Math.min(200,capacity));
    if(!batch.length){setErrors(['This workspace has reached its 500-candidate limit. Export or remove older results before adding more.']);return;}
    const initialErrors:string[]=[];
    if(all.length>200)initialErrors.push(`Selected ${all.length} files. Only the first 200 were queued; select the rest in another batch.`);
    if(all.length>capacity)initialErrors.push(`This workspace has room for ${capacity} more candidates. Extra files were not queued.`);
    setBusy(true);setErrors(initialErrors);setBatchSummary('');setFailedFiles([]);setTab('screening');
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
          setReviews(previous=>[{...data.review,roleScope:batchScope},...previous]);
          setSelected(previous=>previous||data.review.id);
          succeeded++;
        }catch(error){failed++;retryFiles.push(file);setErrors(previous=>[...previous,`${file.name}: ${error instanceof Error?error.message:'Analysis failed.'}`]);}
        completed++;setProgress(`Processed ${completed} of ${batch.length} · ${succeeded} analyzed · ${failed} failed`);
      }
    };
    await Promise.all(Array.from({length:Math.min(2,batch.length)},()=>worker()));
    setBatchSummary(`${succeeded} of ${batch.length} resumes analyzed. ${failed?`${failed} need attention.`:'All files completed.'}`);
    setFailedFiles(retryFiles);
    setBusy(false);setProgress('');
    if(input.current)input.current.value='';if(folderInput.current)folderInput.current.value='';
  }
  function toggleShortlist(id:string){setReviews(items=>items.map(r=>r.id===id?{...r,status:r.status==='shortlisted'?'review':'shortlisted'}:r));}
  async function generatePost(){setPostError('');setBusy(true);try{const response=await fetch('/api/post',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jd})});const data=await response.json();if(!response.ok)throw new Error(data.error||'Generation failed');setPost(data.post);setPostView('preview');setDraftNeedsRefresh(false);}catch(error){setPostError(error instanceof Error?error.message:'Generation failed');}finally{setBusy(false);}}
  async function openPlatform(name:string){if(draftNeedsRefresh)return;window.open(platformUrl(name),'_blank','noopener,noreferrer');try{await navigator.clipboard.writeText(post);setHandoffMessage(`Posting copied. Paste it into ${name} and submit there.`);}catch{setHandoffMessage(`Opened ${name}. Use the Copy posting button before submitting.`);}}
  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><span className="brand-mark"><Sparkles size={19}/></span><span>shortlist<span className="brand-light">studio</span></span></div>
      <div className="workspace-label">WORKSPACE</div>
      <button className="mobile-nav-trigger" aria-expanded={mobileMenu} aria-controls="mobile-navigation" onClick={()=>setMobileMenu(!mobileMenu)}><span>{tab==='screening'?'Candidate screening':tab==='shortlist'?`Shortlist (${shortlisted.length})`:tab==='post'?'Job posting':'Profile'}</span><ChevronDown size={18} className={mobileMenu?'chevron-open':''}/></button>
      <nav id="mobile-navigation" className={mobileMenu?'nav-open':''} aria-label="Main navigation">
        <button className={tab==='screening'?'nav-item active':'nav-item'} onClick={()=>navigate('screening')}><Users size={18}/> Candidate screening {reviews.length>0&&<span className="nav-count">{reviews.length}</span>}</button>
        <button className={tab==='shortlist'?'nav-item active':'nav-item'} onClick={()=>navigate('shortlist')}><CheckCircle2 size={18}/> Shortlist <span className="nav-count">{shortlisted.length}</span></button>
        <button className={tab==='post'?'nav-item active':'nav-item'} onClick={()=>navigate('post')}><FileText size={18}/> Job posting</button>
        <button className={tab==='profile'?'nav-item active':'nav-item'} onClick={()=>navigate('profile')}><UserRound size={18}/> Profile</button>
      </nav>
      <div className="sidebar-bottom"><div className="tip"><div className="tip-icon"><Sparkles size={17}/></div><strong>Human first hiring</strong><p>Every recommendation stays in your hands.</p></div><div className="sidebar-foot">{mode==='ai'?'AI connected':'AI unavailable'} · Recruiter workspace</div></div>
    </aside>
    <main className="main">
    {tab==='profile'&&<div className="page-content profile-page"><div className="page-title"><div><h1>Your profile</h1><p>Update the name and photo shown in your workspace.</p></div></div><section className="panel profile-panel"><div className="profile-photo-row"><div className="profile-photo">{profile.image?<img src={profile.image} alt="Your profile"/>:<UserRound size={32}/>}</div><div><strong>Profile photo</strong><p>JPG, PNG, or WebP · up to 2 MB</p><input ref={profileInput} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={event=>uploadProfile(event.target.files?.[0])}/><button className="outline-btn" onClick={()=>profileInput.current?.click()} disabled={profileBusy}>Change photo</button></div></div><label className="profile-field">Name<input value={profile.name} onChange={event=>setProfile(previous=>({...previous,name:event.target.value}))} placeholder="Your name" maxLength={80}/></label><label className="profile-field">Email<input value={profile.email||authUser?.email||''} readOnly/></label><div className="profile-actions"><button className="primary-btn" onClick={saveProfile} disabled={profileBusy||profile.name.trim().length<2}>Save profile</button><button className="outline-btn" onClick={signOut}>Sign out</button></div><p role="status" className="profile-status">{profileStatus}</p></section></div>}
    {tab==='screening'&&<div className="page-content"><div className="page-title"><div><div className="eyebrow">CANDIDATE SCREENING</div><h1>Find your next <em>great fit.</em></h1><p>Define what matters, add resumes, and review the evidence.</p></div>{shortlisted.length>0&&<button className="outline-btn" onClick={()=>downloadCsv(shortlisted)}><Download size={16}/> Export shortlist ({shortlisted.length})</button>}</div><div className="screen-grid"><section className="panel setup-panel"><div className="panel-heading"><span className="step-badge">1</span><div><h2>Define the role</h2><p>Start with a job description, then adjust the screening criteria.</p></div></div><RoleBuilder description={jd} onApply={applyRole} disabled={!readyForChanges}/><label className="field-label" htmlFor="jd">JOB DESCRIPTION</label><textarea id="jd" className="jd-input" value={jd} onChange={e=>setJd(e.target.value)} placeholder="Paste a job description here..."/><div className="criteria-heading"><span className="field-label">SCREENING CRITERIA</span><span className="muted-small">{criteria.length}/12</span></div><div className="criteria-list">{criteria.map(c=><div className="criterion" key={c.id}><div className="criterion-main"><span className="criterion-dot"/><span>{c.label}</span></div><button className={c.required?'mini-pill required':'mini-pill'} onClick={()=>updateCriterion(c.id,{required:!c.required,weight:c.required?1:2})}>{c.required?'Required':'Preferred'}</button><button className="icon-btn" aria-label={`Remove ${c.label}`} onClick={()=>setCriteria(criteria.filter(x=>x.id!==c.id))}><X size={15}/></button></div>)}</div><div className="add-row"><input aria-label="New criterion" value={newCriterion} onChange={e=>setNewCriterion(e.target.value)} onKeyDown={e=>e.key==='Enter'&&addCriterion()} placeholder="Add a criterion..."/><button aria-label="Add criterion" onClick={addCriterion}><Plus size={18}/></button></div></section><section className="panel upload-panel"><div className="panel-heading"><span className="step-badge">2</span><div><h2>Add resumes</h2><p>Each file is analyzed separately. One unreadable file will not stop the batch.</p></div></div><input ref={input} type="file" accept=".pdf,.docx" multiple hidden onChange={e=>handleFiles(e.target.files)}/><input ref={element=>{folderInput.current=element;if(element)element.setAttribute('webkitdirectory','');}} type="file" multiple hidden onChange={e=>handleFiles(e.target.files)}/><div className="dropzone"><span className="upload-icon"><UploadCloud size={27}/></span><strong>{busy?'Analyzing your queue…':'Add PDF or DOCX resumes'}</strong><span>Up to 200 files per selection · 4 MB per file · 500 saved candidates</span><div className="upload-choices"><button onClick={()=>input.current?.click()} disabled={busy||!criteria.length}>Choose files</button><button onClick={()=>folderInput.current?.click()} disabled={busy||!criteria.length}>Choose folder</button></div><small>{busy?'Keep this tab open until processing finishes.':'Select many files at once. The app analyzes them automatically, two at a time.'}</small></div>{batchSummary&&<p className="batch-summary" role="status">{batchSummary}</p>}{progress&&<div className="progress" role="status"><span className="spinner"/>{progress}</div>}{errors.length>0&&<div className="error-box" role="alert"><strong>Some files need attention</strong>{errors.slice(0,20).map((e,i)=><p key={i}>{e}</p>)}{errors.length>20&&<p>{errors.length-20} more files need attention.</p>}</div>}{failedFiles.length>0&&<button className="outline-btn retry-files" onClick={()=>handleFiles(failedFiles)} disabled={busy}>Retry failed files ({failedFiles.length})</button>}</section></div>{reviews.length>0&&<section className="results"><div className="results-head"><div><span className="eyebrow">REVIEW RESULTS</span><h2>Candidate shortlist</h2><p>{reviews.length} candidates reviewed · {shortlisted.length} shortlisted</p></div><div className="results-tools"><span className="disclaimer">Based on resume evidence</span><BulkShortlist key={scope??'no-role'} ranked={currentRanked} onConfirm={ids=>updateShortlist(ids,'shortlisted')} onUndo={ids=>updateShortlist(ids,'review')} disabled={busy||!currentRanked.length}/></div></div>{oldReviewCount>0&&<p className="review-scope-notice">Bulk selection only includes résumés reviewed with this role and criteria. Earlier reviews stay below for manual review.</p>}{saveStatus&&<p className="workspace-save-status" role="status">{saveStatus}</p>}<div className="results-layout"><div className="candidate-list">{ranked.map((r,i)=><button key={r.id} className={selected===r.id?'candidate-card selected':'candidate-card'} onClick={()=>setSelected(r.id)}><span className="rank">{String(i+1).padStart(2,'0')}</span><span className="candidate-avatar">{r.name.split(' ').slice(0,2).map(x=>x[0]).join('').toUpperCase()}</span><span className="candidate-info"><strong>{r.name}</strong><small>{r.fileName}</small><span>{r.summary}</span></span><span className="candidate-right"><b>{r.score}<small>%</small></b>{r.status==='shortlisted'&&<small className="shortlisted-label"><Check size={12}/> Shortlisted</small>}</span></button>)}</div>{current&&<div className="detail-panel"><div className="detail-top"><span className="eyebrow">CANDIDATE REVIEW</span><button className="icon-btn" aria-label="Close details" onClick={()=>setSelected(null)}><X size={18}/></button></div><div className="detail-title"><span className="detail-avatar">{current.name.split(' ').slice(0,2).map(x=>x[0]).join('').toUpperCase()}</span><div><h3>{current.name}</h3><p>{current.fileName}</p></div></div><div className="score-band"><div><span>RUBRIC MATCH</span><strong>{current.score}%</strong></div><p>Evidence coverage for your selected criteria. Verify depth and context in conversation.</p></div><h4>Evidence by criterion</h4><div className="evidence-list">{current.evidence.map((e,i)=><div className="evidence" key={i}><div><span className={e.score?'evidence-mark yes':'evidence-mark'}>{e.score?<Check size={13}/>:<Search size={12}/>}</span><strong>{e.criterion}</strong><small>{e.score?'Found':'Unverified'}</small></div><p>{e.excerpt?`“${e.excerpt}”`:e.note}</p></div>)}</div>{current.gaps.length>0&&<div className="gap-box"><strong>Clarify in conversation</strong><p>No clear resume evidence for {current.gaps.join(', ')}.</p></div>}<button className={current.status==='shortlisted'?'shortlist-btn added':'shortlist-btn'} onClick={()=>toggleShortlist(current.id)}>{current.status==='shortlisted'?<><Check size={16}/> Added to shortlist</>:<><Plus size={16}/> Add to shortlist</>}</button></div>}</div></section>}</div>}
    {tab==='shortlist'&&<div className="page-content"><div className="page-title"><div><div className="eyebrow">YOUR DECISIONS</div><h1>Your <em>shortlist.</em></h1><p>{shortlisted.length} {shortlisted.length===1?'candidate':'candidates'} selected for the next conversation.</p></div>{shortlisted.length>0&&<button className="outline-btn" onClick={()=>downloadCsv(shortlisted)}><Download size={16}/> Export CSV</button>}</div>{shortlisted.length===0?<div className="shortlist-empty"><CheckCircle2 size={34}/><h2>No one shortlisted yet</h2><p>Review candidates and add the people you want to speak with.</p><button className="primary-btn" onClick={()=>navigate('screening')}>Review candidates <ArrowRight size={16}/></button></div>:<div className="shortlist-grid">{rankReviews(shortlisted).map(r=><article className="shortlist-card" key={r.id}><div className="shortlist-card-top"><span className="detail-avatar">{r.name.split(' ').slice(0,2).map(x=>x[0]).join('').toUpperCase()}</span><span><h2>{r.name}</h2><small>{r.fileName}</small></span><b>{r.score}%</b></div><p>{r.summary}</p><div className="shortlist-actions"><button className="outline-btn" onClick={()=>setSelected(selected===r.id?null:r.id)}>{selected===r.id?'Hide review':'View review'} <ChevronDown size={15}/></button><button className="remove-btn" onClick={()=>toggleShortlist(r.id)}>Remove</button></div>{selected===r.id&&<div className="shortlist-review"><strong>Evidence by criterion</strong>{r.evidence.map((e,i)=><div key={i}><span>{e.criterion} · {e.score?'Found':'Unverified'}</span><p>{e.excerpt||e.note}</p></div>)}</div>}</article>)}</div>}</div>}
    {tab==='post'&&<div className="page-content"><div className="page-title"><div><div className="eyebrow">JOB POSTING STUDIO</div><h1>Share the role <em>beautifully.</em></h1><p>Draft a clear posting, then choose where it belongs.</p></div></div><div className="post-grid"><section className="panel"><div className="panel-heading"><span className="step-badge">1</span><div><h2>Your job description</h2><p>Edit the source before generating your post.</p></div></div><RoleBuilder description={jd} onApply={applyRole} disabled={!readyForChanges}/><textarea className="jd-input post-jd" aria-label="Job description for post" value={jd} onChange={e=>setJd(e.target.value)}/><button className="primary-btn full" onClick={generatePost} disabled={!jd.trim()||busy}><WandSparkles size={17}/> {busy?"Generating...":"Generate posting"}</button>{postError&&<p className="post-error" role="alert">{postError}</p>}</section><section className="panel"><div className="panel-heading"><span className="step-badge">2</span><div><h2>Ready to publish</h2><p>Review and edit every word before you share it.</p></div></div>{post?<><div className="post-view-tabs" role="tablist" aria-label="Posting view"><button role="tab" aria-selected={postView==='preview'} className={postView==='preview'?'active':''} onClick={()=>setPostView('preview')}>Preview</button><button role="tab" aria-selected={postView==='edit'} className={postView==='edit'?'active':''} onClick={()=>setPostView('edit')}>Edit text</button></div>{postView==='preview'?<div className="post-preview"><ReactMarkdown>{post}</ReactMarkdown></div>:<textarea className="post-output" aria-label="Editable job posting" value={post} onChange={e=>setPost(e.target.value)}/>}<>{draftNeedsRefresh&&<p className="review-scope-notice" role="status">The role changed. Regenerate the posting before copying it.</p>}<button className="outline-btn full" disabled={draftNeedsRefresh} onClick={async()=>{await navigator.clipboard.writeText(post);setCopied(true);setTimeout(()=>setCopied(false),2000)}}>{copied?<Check size={16}/>:<FileText size={16}/>} {copied?'Copied':'Copy posting'}</button></></>:<div className="empty-post"><FileText size={32}/><strong>Your posting appears here</strong><p>Generate a first draft from the description, then make it your own.</p></div>}</section></div><div className="platform-section"><div><span className="eyebrow">DISTRIBUTION GUIDE</span><h2>Where to share it</h2><p>Suggested from the role and location in your description. Confirm audience and posting rules before publishing.</p></div><div className="platform-grid">{suggestPlatforms(jd).map(channel=><div key={channel.name}><span className={`platform-letter ${channel.color}`}>{channel.mark}</span><strong>{channel.name}</strong><p>{channel.reason}</p><button className="platform-action" disabled={!post} onClick={()=>openPlatform(channel.name)}>Copy & open posting page <ExternalLink size={13}/></button></div>)}</div><p className="handoff-note" role="status">{handoffMessage||"A recruiter must review and submit on the platform. Direct posting requires that platform’s approved integration."}</p></div></div>}
    </main></div>;
}
