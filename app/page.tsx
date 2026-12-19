'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, BriefcaseBusiness, Check, CheckCircle2, ChevronDown, ChevronRight, Download, ExternalLink, FileText, LayoutDashboard, Plus, Search, Sparkles, UploadCloud, Users, WandSparkles, X } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { Criterion, Review, rankReviews, reviewResume, suggestCriteria } from '../lib/screening';
import { getSession, signIn as authSignIn, signOut as authSignOut } from 'next-auth/react';

type Tab = 'overview' | 'screening' | 'shortlist' | 'post';
const sampleJD = `Senior Frontend Engineer\nWe are looking for a frontend engineer to build thoughtful products for a growing team. You will build accessible interfaces with React and TypeScript, collaborate with designers in Figma, work with REST APIs, and write reliable tests. Experience with Node.js and AWS is a plus. Strong communication and problem solving are essential. Remote, India.`;
const sampleResumes = [
  { fileName: 'Aisha_Mehta_Resume.txt', text: 'Aisha Mehta\nFrontend Engineer with 5 years of experience. Led development of accessible React and TypeScript interfaces for a fintech platform. Collaborated with designers in Figma and integrated REST APIs. Wrote unit and integration testing suites. Built a Node.js service and deployed on AWS. Presented design tradeoffs to product and engineering teams.' },
  { fileName: 'Rohan_Kapoor_Resume.txt', text: 'Rohan Kapoor\nFull Stack Developer with 4 years of experience. Built React dashboards and Node.js services. Designed REST APIs and maintained PostgreSQL databases. Worked with AWS deployment pipelines and Docker. Mentored two junior engineers.' },
  { fileName: 'Maya_Sen_Resume.txt', text: 'Maya Sen\nProduct Designer with 6 years of experience. Led user research and prototyped interfaces in Figma. Worked closely with engineers on design systems and accessibility. Communicated findings to leadership and product teams.' },
  { fileName: 'Dev_Patel_Resume.txt', text: 'Dev Patel\nSoftware Engineer. Developed TypeScript applications and comprehensive testing coverage. Integrated REST APIs for customer portals. Collaborated with a distributed team and documented technical decisions.' },
];
function makePost(jd: string) {
  const lines = jd.split('\n').map(x => x.trim()).filter(Boolean);
  const title = lines[0] || 'New opportunity';
  const sentences = lines.slice(1).join(' ').split(/(?<=[.!?])\s+/).map(x=>x.trim()).filter(Boolean);
  const intro = sentences.shift() || 'Explore this opportunity with our team.';
  const details = sentences.map(sentence=>`• ${sentence}`).join('\n');
  return `${title}\n\n${intro}\n\nRole details\n${details || '• See the job description for requirements and responsibilities.'}\n\nHow to apply\nSend your resume and a short note about relevant work.\n\nWe welcome applicants with varied backgrounds and experiences.`;
}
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
  const [tab,setTab] = useState<Tab>('overview');
  const [jd,setJd] = useState(sampleJD);
  const [criteria,setCriteria] = useState<Criterion[]>(suggestCriteria(sampleJD));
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
  const [mode,setMode] = useState<'demo'|'ai'>('demo');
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
  const input = useRef<HTMLInputElement>(null);
  const ranked = useMemo(()=>rankReviews(reviews),[reviews]);
  const current = reviews.find(r=>r.id===selected);
  const shortlisted = reviews.filter(r=>r.status==='shortlisted');
  function navigate(next: Tab){setTab(next);setMobileMenu(false);}
  useEffect(()=>{fetch('/api/status').then(r=>r.json()).then(data=>{setMode(data.mode==='ai'?'ai':'demo');setAccountsReady(data.accounts===true);setEmailReady(data.emailEnabled===true);}).catch(()=>{});},[]);
  useEffect(()=>{
    const fragment=new URLSearchParams(window.location.hash.slice(1));
    const verify=fragment.get('verify');
    const reset=fragment.get('reset');
    if(!verify&&!reset)return;
    window.history.replaceState(null,'',window.location.pathname+window.location.search);
    if(reset){setResetToken(reset);setAuthFlow('reset');setAuthStatus('Choose a new password of at least 12 characters.');return;}
    setAuthStatus('Verifying your email…');
    fetch('/api/verify-email',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token:verify})})
      .then(async response=>{const data=await response.json();setAuthStatus(response.ok?'Email verified. You can now sign in.':data.error||'Could not verify this link.');})
      .catch(()=>setAuthStatus('Could not verify this link. Please try again.'));
  },[]);
  useEffect(()=>{if(!accountsReady)return;getSession().then(session=>{if(session?.user?.id){setAuthUser({id:session.user.id,email:session.user.email||''});loadWorkspace();}});},[accountsReady]);
  async function loadWorkspace(){
    const response=await fetch('/api/workspace');
    if(!response.ok){setAuthStatus('Could not load your workspace.');return;}
    const data=await response.json();
    if(data.workspace){setJd(data.workspace.jd);setCriteria(data.workspace.criteria);setPost(data.workspace.post);setReviews(data.workspace.reviews);}
    setWorkspaceLoaded(true);setSaveStatus('Saved to your account');
  }
  useEffect(()=>{
    if(!accountsReady||!authUser||!workspaceLoaded)return;
    setSaveStatus('Saving…');
    const timer=setTimeout(async()=>{
      try{const response=await fetch('/api/workspace',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({jd,criteria,post,reviews})});setSaveStatus(response.ok?'Saved to your account':'Save failed. Please retry.');}
      catch{setSaveStatus('Save failed. Please retry.');}
    },800);
    return ()=>clearTimeout(timer);
  },[accountsReady,authUser,workspaceLoaded,jd,criteria,post,reviews]);
  async function signIn(){
    if(!authEmail.trim()||!authPassword)return;
    setAuthStatus('Signing in…');
    const result=await authSignIn('credentials',{email:authEmail.trim(),password:authPassword,redirect:false});
    if(result?.error){setAuthStatus(emailReady?'Invalid credentials or email not yet verified.':'Invalid email or password.');return;}
    const session=await getSession();
    if(session?.user?.id){setAuthUser({id:session.user.id,email:session.user.email||''});setAuthPassword('');setAuthStatus('');await loadWorkspace();}
  }
  async function signUp(){
    if(!authEmail.trim()||authPassword.length<12){setAuthStatus('Use a valid email and a password of at least 12 characters.');return;}
    setAuthStatus('Creating account…');
    const response=await fetch('/api/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:authEmail.trim(),password:authPassword})});
    if(!response.ok){const data=await response.json();setAuthStatus(data.error||'Could not create account.');return;}
    const data=await response.json();
    if(data.verificationRequired){setAuthPassword('');setAuthStatus(data.emailDeliveryFailed?'Account created, but the email could not be sent. Please try Resend verification shortly.':'Check your email for a verification link, then sign in.');return;}
    await signIn();
  }
  async function requestAccountEmail(purpose:'verify'|'reset'){
    if(!authEmail.trim()){setAuthStatus('Enter your email address first.');return;}
    setAuthStatus('Sending link…');
    try{const response=await fetch('/api/request-account-email',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:authEmail.trim(),purpose})});const data=await response.json();setAuthStatus(response.ok?data.message:data.error||'Could not send a link.');}
    catch{setAuthStatus('Could not send a link. Please try again.');}
  }
  async function resetPassword(){
    if(authPassword.length<12){setAuthStatus('Use a password of at least 12 characters.');return;}
    setAuthStatus('Updating password…');
    try{const response=await fetch('/api/reset-password',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token:resetToken,password:authPassword})});const data=await response.json();if(!response.ok){setAuthStatus(data.error||'Could not reset password.');return;}setResetToken('');setAuthPassword('');setAuthFlow('default');setAuthStatus('Password updated. You can now sign in.');}
    catch{setAuthStatus('Could not reset password. Please try again.');}
  }
  async function signOut(){await authSignOut({redirect:false});setAuthUser(null);setWorkspaceLoaded(false);setReviews([]);setSelected(null);setJd(sampleJD);setCriteria(suggestCriteria(sampleJD));setPost('');setAuthStatus('Signed out.');setSaveStatus('');navigate('overview');}
  function updateCriterion(id:string,patch:Partial<Criterion>){setCriteria(items=>items.map(c=>c.id===id?{...c,...patch}:c));}
  async function suggestRoleCriteria(){
    if(mode==='demo'){setCriteria(suggestCriteria(jd));return;}
    setBusy(true);setErrors([]);
    try{const response=await fetch('/api/criteria',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jd})});const data=await response.json();if(!response.ok)throw new Error(data.error||'Could not suggest criteria');setCriteria(data.criteria);}
    catch(error){setErrors([error instanceof Error?error.message:'Could not suggest criteria']);}
    finally{setBusy(false);}
  }
  function addCriterion(){const label=newCriterion.trim();if(!label || criteria.length>=12)return;setCriteria([...criteria,{id:crypto.randomUUID(),label,required:false,weight:1}]);setNewCriterion('');}
  function loadDemo(){const next=rankReviews(sampleResumes.map(item=>reviewResume(item.fileName,item.text,criteria)));setReviews(next);setSelected(next[0].id);setErrors([]);setTab('screening');}
  async function handleFiles(files: FileList | null){
    if(!files?.length)return;const batch=Array.from(files).slice(0,10);setBusy(true);setErrors([]);const next:Review[]=[];const failures:string[]=[];
    for(let i=0;i<batch.length;i++){const file=batch[i];setProgress(`Analyzing ${i+1} of ${batch.length} · ${file.name}`);try{const body=new FormData();body.append('file',file);body.append('criteria',JSON.stringify(criteria));const response=await fetch('/api/analyze',{method:'POST',body});const data=await response.json();if(!response.ok)throw new Error(data.error||'Analysis failed');next.push(data.review);}catch(error){failures.push(`${file.name}: ${error instanceof Error?error.message:'Unknown error'}`);}}
    setReviews(previous=>[...next,...previous]);setErrors(failures);setSelected(next[0]?.id||null);setBusy(false);setProgress('');setTab('screening');if(input.current)input.current.value='';
  }
  function toggleShortlist(id:string){setReviews(items=>items.map(r=>r.id===id?{...r,status:r.status==='shortlisted'?'review':'shortlisted'}:r));}
  async function generatePost(){setPostError('');if(mode==='demo'){setPost(makePost(jd));setPostView('preview');return;}setBusy(true);try{const response=await fetch('/api/post',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jd})});const data=await response.json();if(!response.ok)throw new Error(data.error||'Generation failed');setPost(data.post);setPostView('preview');}catch(error){setPostError(error instanceof Error?error.message:'Generation failed');}finally{setBusy(false);}}
  async function openPlatform(name:string){window.open(platformUrl(name),'_blank','noopener,noreferrer');try{await navigator.clipboard.writeText(post);setHandoffMessage(`Posting copied. Paste it into ${name} and submit there.`);}catch{setHandoffMessage(`Opened ${name}. Use the Copy posting button before submitting.`);}}
  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><span className="brand-mark"><Sparkles size={19}/></span><span>shortlist<span className="brand-light">studio</span></span></div>
      <div className="workspace-label">WORKSPACE</div>
      <button className="mobile-nav-trigger" aria-expanded={mobileMenu} aria-controls="mobile-navigation" onClick={()=>setMobileMenu(!mobileMenu)}><span>{tab==='overview'?'Overview':tab==='screening'?'Candidate screening':tab==='shortlist'?`Shortlist (${shortlisted.length})`:'Job posting'}</span><ChevronDown size={18} className={mobileMenu?'chevron-open':''}/></button>
      <nav id="mobile-navigation" className={mobileMenu?'nav-open':''} aria-label="Main navigation">
        <button className={tab==='overview'?'nav-item active':'nav-item'} onClick={()=>navigate('overview')}><LayoutDashboard size={18}/> Overview</button>
        <button className={tab==='screening'?'nav-item active':'nav-item'} onClick={()=>navigate('screening')}><Users size={18}/> Candidate screening {reviews.length>0&&<span className="nav-count">{reviews.length}</span>}</button>
        <button className={tab==='shortlist'?'nav-item active':'nav-item'} onClick={()=>navigate('shortlist')}><CheckCircle2 size={18}/> Shortlist <span className="nav-count">{shortlisted.length}</span></button>
        <button className={tab==='post'?'nav-item active':'nav-item'} onClick={()=>navigate('post')}><FileText size={18}/> Job posting</button>
      </nav>
      <div className="auth-box">{accountsReady?(authUser?<><strong>Signed in</strong><small>{authUser.email}</small><span>{saveStatus||'Loading workspace…'}</span><button onClick={signOut}>Sign out</button></>:<>
        <strong>{authFlow==='reset'?'Set a new password':authFlow==='forgot'?'Reset your password':'Save your work'}</strong>
        <p>{authFlow==='reset'?'Your reset link can be used once.':authFlow==='forgot'?'Enter your account email for a reset link.':emailReady?'Sign in to keep your shortlist across sessions.':'Sign in to your workspace. New accounts will be available once email verification is configured.'}</p>
        {authFlow!=='reset'&&<input type="email" aria-label="Email address" placeholder="you@company.com" value={authEmail} onChange={e=>setAuthEmail(e.target.value)}/>}
        {authFlow!=='forgot'&&<input type="password" aria-label={authFlow==='reset'?'New password':'Password'} placeholder={authFlow==='reset'?'New password (12+ characters)':'Password'} value={authPassword} onChange={e=>setAuthPassword(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')authFlow==='reset'?resetPassword():signIn();}}/>}
        {authFlow==='reset'?<div className="auth-actions"><button onClick={resetPassword} disabled={authPassword.length<12}>Update password</button></div>:authFlow==='forgot'?<div className="auth-actions"><button onClick={()=>requestAccountEmail('reset')} disabled={!authEmail.trim()}>Send reset link</button><button className="auth-text-button" onClick={()=>{setAuthFlow('default');setAuthStatus('');}}>Back to sign in</button></div>:<><div className="auth-actions"><button onClick={signIn} disabled={!authEmail.trim()||!authPassword}>Sign in</button><button onClick={signUp} disabled={!emailReady||!authEmail.trim()||authPassword.length<12}>Create account</button></div>{emailReady&&<div className="auth-links"><button onClick={()=>{setAuthFlow('forgot');setAuthPassword('');setAuthStatus('');}}>Forgot password?</button><button onClick={()=>requestAccountEmail('verify')}>Resend verification</button></div>}</>}
        <span role="status">{authStatus}</span>
      </>):<><strong>Session only</strong><p>Sign-in and saved work will be available when the database is connected.</p></>}</div>
      <div className="sidebar-bottom"><div className="tip"><div className="tip-icon"><Sparkles size={17}/></div><strong>Human first hiring</strong><p>Every recommendation stays in your hands.</p></div><div className="sidebar-foot">{mode==='ai'?'AI connected':'Local demo'} · Recruiter workspace</div></div>
    </aside>
    <main className="main">
    {tab==='overview'&&<div className="page-content"><div className="eyebrow">THE RECRUITER WORKSPACE</div><div className="hero"><div><h1>Find the people<br/><em>worth meeting.</em></h1><p>Turn a role and a stack of resumes into a clear, evidence-backed shortlist. You make the call, with the context you need.</p><button className="primary-btn" onClick={()=>setTab('screening')}>Start screening <ArrowRight size={17}/></button></div><div className="hero-art" aria-hidden="true"><div className="art-card art-back"><div className="art-line short"/><div className="art-line"/><div className="art-line medium"/></div><div className="art-card art-front"><div className="art-profile"><span>AM</span><div><div className="art-line medium"/><div className="art-line short"/></div><b>92</b></div><div className="art-line"/><div className="art-line medium"/><div className="art-tags"><i>React</i><i>TypeScript</i><i>+3</i></div></div><div className="art-spark">✦</div></div></div><div className="section-heading"><div><span className="eyebrow">YOUR WORKFLOW</span><h2>From job description to decision</h2></div></div><div className="feature-grid"><button className="feature-card" onClick={()=>setTab('screening')}><span className="feature-icon purple"><Users size={22}/></span><span className="feature-number">01 / CORE WORKFLOW</span><h3>Screen candidates</h3><p>Upload PDF or DOCX resumes, compare them against your criteria, and build a shortlist with reasons.</p><span className="text-link">Open screening <ArrowRight size={16}/></span></button><button className="feature-card" onClick={()=>setTab('post')}><span className="feature-icon peach"><BriefcaseBusiness size={22}/></span><span className="feature-number">02 / ROLE OUTREACH</span><h3>Create a job posting</h3><p>Turn your job description into an editable post and discover the best places to share it.</p><span className="text-link">Create posting <ArrowRight size={16}/></span></button></div><div className="notice"><CheckCircle2 size={19}/><p><strong>Built for thoughtful decisions.</strong> Scores show resume evidence and missing information. They are a starting point for review, never an automatic rejection.</p></div></div>}
    {tab==='screening'&&<div className="page-content"><div className="page-title"><div><div className="eyebrow">CANDIDATE SCREENING</div><h1>Find your next <em>great fit.</em></h1><p>Define what matters, add resumes, and review the evidence.</p></div>{shortlisted.length>0&&<button className="outline-btn" onClick={()=>downloadCsv(shortlisted)}><Download size={16}/> Export shortlist ({shortlisted.length})</button>}</div><div className="screen-grid"><section className="panel setup-panel"><div className="panel-heading"><span className="step-badge">1</span><div><h2>Define the role</h2><p>Start with a job description, then adjust the screening criteria.</p></div></div><label className="field-label" htmlFor="jd">JOB DESCRIPTION</label><textarea id="jd" className="jd-input" value={jd} onChange={e=>setJd(e.target.value)} placeholder="Paste a job description here..."/><button className="subtle-btn" onClick={suggestRoleCriteria} disabled={busy||!jd.trim()}><WandSparkles size={16}/> Suggest criteria from description</button><div className="criteria-heading"><span className="field-label">SCREENING CRITERIA</span><span className="muted-small">{criteria.length}/12</span></div><div className="criteria-list">{criteria.map(c=><div className="criterion" key={c.id}><div className="criterion-main"><span className="criterion-dot"/><span>{c.label}</span></div><button className={c.required?'mini-pill required':'mini-pill'} onClick={()=>updateCriterion(c.id,{required:!c.required,weight:c.required?1:2})}>{c.required?'Required':'Preferred'}</button><button className="icon-btn" aria-label={`Remove ${c.label}`} onClick={()=>setCriteria(criteria.filter(x=>x.id!==c.id))}><X size={15}/></button></div>)}</div><div className="add-row"><input aria-label="New criterion" value={newCriterion} onChange={e=>setNewCriterion(e.target.value)} onKeyDown={e=>e.key==='Enter'&&addCriterion()} placeholder="Add a criterion..."/><button aria-label="Add criterion" onClick={addCriterion}><Plus size={18}/></button></div></section><section className="panel upload-panel"><div className="panel-heading"><span className="step-badge">2</span><div><h2>Add resumes</h2><p>Each file is analyzed separately. One unreadable file will not stop the batch.</p></div></div><input ref={input} type="file" accept=".pdf,.docx" multiple hidden onChange={e=>handleFiles(e.target.files)}/><button className="dropzone" disabled={busy||!criteria.length} onClick={()=>input.current?.click()}><span className="upload-icon"><UploadCloud size={27}/></span><strong>{busy?'Analyzing resumes...':'Choose PDF or DOCX files'}</strong><span>Up to 10 files per batch · 5 MB each</span><span className="upload-action">Browse files <ArrowRight size={14}/></span></button><div className="demo-box"><span className="demo-icon"><Sparkles size={17}/></span><div><strong>Want to try it first?</strong><p>Load four synthetic resumes as an offline preview, or upload files for AI analysis.</p></div><button onClick={loadDemo} disabled={!criteria.length||busy}>Try demo</button></div>{progress&&<div className="progress" role="status"><span className="spinner"/>{progress}</div>}{errors.length>0&&<div className="error-box" role="alert"><strong>Some files need attention</strong>{errors.map((e,i)=><p key={i}>{e}</p>)}</div>}</section></div>{reviews.length>0&&<section className="results"><div className="results-head"><div><span className="eyebrow">REVIEW RESULTS</span><h2>Candidate shortlist</h2><p>{reviews.length} candidates reviewed · {shortlisted.length} shortlisted</p></div><span className="disclaimer">Based on resume evidence</span></div><div className="results-layout"><div className="candidate-list">{ranked.map((r,i)=><button key={r.id} className={selected===r.id?'candidate-card selected':'candidate-card'} onClick={()=>setSelected(r.id)}><span className="rank">{String(i+1).padStart(2,'0')}</span><span className="candidate-avatar">{r.name.split(' ').slice(0,2).map(x=>x[0]).join('').toUpperCase()}</span><span className="candidate-info"><strong>{r.name}</strong><small>{r.fileName}</small><span>{r.summary}</span></span><span className="candidate-right"><b>{r.score}<small>%</small></b>{r.status==='shortlisted'&&<small className="shortlisted-label"><Check size={12}/> Shortlisted</small>}</span></button>)}</div>{current&&<div className="detail-panel"><div className="detail-top"><span className="eyebrow">CANDIDATE REVIEW</span><button className="icon-btn" aria-label="Close details" onClick={()=>setSelected(null)}><X size={18}/></button></div><div className="detail-title"><span className="detail-avatar">{current.name.split(' ').slice(0,2).map(x=>x[0]).join('').toUpperCase()}</span><div><h3>{current.name}</h3><p>{current.fileName}</p></div></div><div className="score-band"><div><span>RUBRIC MATCH</span><strong>{current.score}%</strong></div><p>Evidence coverage for your selected criteria. Verify depth and context in conversation.</p></div><h4>Evidence by criterion</h4><div className="evidence-list">{current.evidence.map((e,i)=><div className="evidence" key={i}><div><span className={e.score?'evidence-mark yes':'evidence-mark'}>{e.score?<Check size={13}/>:<Search size={12}/>}</span><strong>{e.criterion}</strong><small>{e.score?'Found':'Unverified'}</small></div><p>{e.excerpt?`“${e.excerpt}”`:e.note}</p></div>)}</div>{current.gaps.length>0&&<div className="gap-box"><strong>Clarify in conversation</strong><p>No clear resume evidence for {current.gaps.join(', ')}.</p></div>}<button className={current.status==='shortlisted'?'shortlist-btn added':'shortlist-btn'} onClick={()=>toggleShortlist(current.id)}>{current.status==='shortlisted'?<><Check size={16}/> Added to shortlist</>:<><Plus size={16}/> Add to shortlist</>}</button></div>}</div></section>}</div>}
    {tab==='shortlist'&&<div className="page-content"><div className="page-title"><div><div className="eyebrow">YOUR DECISIONS</div><h1>Your <em>shortlist.</em></h1><p>{shortlisted.length} {shortlisted.length===1?'candidate':'candidates'} selected for the next conversation.</p></div>{shortlisted.length>0&&<button className="outline-btn" onClick={()=>downloadCsv(shortlisted)}><Download size={16}/> Export CSV</button>}</div>{shortlisted.length===0?<div className="shortlist-empty"><CheckCircle2 size={34}/><h2>No one shortlisted yet</h2><p>Review candidates and add the people you want to speak with.</p><button className="primary-btn" onClick={()=>navigate('screening')}>Review candidates <ArrowRight size={16}/></button></div>:<div className="shortlist-grid">{rankReviews(shortlisted).map(r=><article className="shortlist-card" key={r.id}><div className="shortlist-card-top"><span className="detail-avatar">{r.name.split(' ').slice(0,2).map(x=>x[0]).join('').toUpperCase()}</span><span><h2>{r.name}</h2><small>{r.fileName}</small></span><b>{r.score}%</b></div><p>{r.summary}</p><div className="shortlist-actions"><button className="outline-btn" onClick={()=>setSelected(selected===r.id?null:r.id)}>{selected===r.id?'Hide review':'View review'} <ChevronDown size={15}/></button><button className="remove-btn" onClick={()=>toggleShortlist(r.id)}>Remove</button></div>{selected===r.id&&<div className="shortlist-review"><strong>Evidence by criterion</strong>{r.evidence.map((e,i)=><div key={i}><span>{e.criterion} · {e.score?'Found':'Unverified'}</span><p>{e.excerpt||e.note}</p></div>)}</div>}</article>)}</div>}</div>}
    {tab==='post'&&<div className="page-content"><div className="page-title"><div><div className="eyebrow">JOB POSTING STUDIO</div><h1>Share the role <em>beautifully.</em></h1><p>Draft a clear posting, then choose where it belongs.</p></div></div><div className="post-grid"><section className="panel"><div className="panel-heading"><span className="step-badge">1</span><div><h2>Your job description</h2><p>Edit the source before generating your post.</p></div></div><textarea className="jd-input post-jd" aria-label="Job description for post" value={jd} onChange={e=>setJd(e.target.value)}/><button className="primary-btn full" onClick={generatePost} disabled={!jd.trim()||busy}><WandSparkles size={17}/> {busy?"Generating...":"Generate posting"}</button>{postError&&<p className="post-error" role="alert">{postError}</p>}</section><section className="panel"><div className="panel-heading"><span className="step-badge">2</span><div><h2>Ready to publish</h2><p>Review and edit every word before you share it.</p></div></div>{post?<><div className="post-view-tabs" role="tablist" aria-label="Posting view"><button role="tab" aria-selected={postView==='preview'} className={postView==='preview'?'active':''} onClick={()=>setPostView('preview')}>Preview</button><button role="tab" aria-selected={postView==='edit'} className={postView==='edit'?'active':''} onClick={()=>setPostView('edit')}>Edit text</button></div>{postView==='preview'?<div className="post-preview"><ReactMarkdown>{post}</ReactMarkdown></div>:<textarea className="post-output" aria-label="Editable job posting" value={post} onChange={e=>setPost(e.target.value)}/>}<button className="outline-btn full" onClick={async()=>{await navigator.clipboard.writeText(post);setCopied(true);setTimeout(()=>setCopied(false),2000)}}>{copied?<Check size={16}/>:<FileText size={16}/>} {copied?'Copied':'Copy posting'}</button></>:<div className="empty-post"><FileText size={32}/><strong>Your posting appears here</strong><p>Generate a first draft from the description, then make it your own.</p></div>}</section></div><div className="platform-section"><div><span className="eyebrow">DISTRIBUTION GUIDE</span><h2>Where to share it</h2><p>Suggested from the role and location in your description. Confirm audience and posting rules before publishing.</p></div><div className="platform-grid">{suggestPlatforms(jd).map(channel=><div key={channel.name}><span className={`platform-letter ${channel.color}`}>{channel.mark}</span><strong>{channel.name}</strong><p>{channel.reason}</p><button className="platform-action" disabled={!post} onClick={()=>openPlatform(channel.name)}>Copy & open posting page <ExternalLink size={13}/></button></div>)}</div><p className="handoff-note" role="status">{handoffMessage||"A recruiter must review and submit on the platform. Direct posting requires that platform’s approved integration."}</p></div></div>}
    </main></div>;
}
