'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { getSession, signIn } from 'next-auth/react';
import { ArrowRight, CheckCircle2, FileText, LockKeyhole, Sparkles, Users } from 'lucide-react';

type Flow='signin'|'signup'|'forgot'|'reset';
export default function Login(){
  const router=useRouter();
  const [flow,setFlow]=useState<Flow>('signin');
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const [token,setToken]=useState('');
  const [status,setStatus]=useState('');
  const [busy,setBusy]=useState(false);
  const [googleEnabled,setGoogleEnabled]=useState<boolean|null>(null);
  useEffect(()=>{
    const fragment=new URLSearchParams(window.location.hash.slice(1));
    const authError=new URLSearchParams(window.location.search).get('error');
    if(authError){
      setStatus(authError==='OAuthCallback'||authError==='OAuthSignin'||authError==='Callback'
        ? 'Google sign-in was interrupted. Open this page in Chrome and try again without changing desktop mode during sign-in.'
        : 'Sign-in could not finish. Please try again.');
      window.history.replaceState(null,'','/login');
    }
    const verify=fragment.get('verify');const reset=fragment.get('reset');
    if(verify||reset)window.history.replaceState(null,'','/login');
    if(reset){setToken(reset);setFlow('reset');}
    if(verify){setStatus('Verifying your email…');fetch('/api/verify-email',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token:verify})}).then(async response=>{const data=await response.json();setStatus(response.ok?'Email verified. Sign in to your workspace.':data.error||'Verification failed.');}).catch(()=>setStatus('Verification failed. Please try again.'));}
    fetch('/api/status').then(r=>r.json()).then(data=>setGoogleEnabled(data.googleEnabled===true)).catch(()=>setGoogleEnabled(false));
    if(!verify&&!reset)getSession().then(session=>{if(session?.user?.id)router.replace('/workspace');});
  },[router]);
  async function submit(){
    if(busy)return;setBusy(true);setStatus('');
    try{
      if(flow==='signin'){
        const result=await signIn('credentials',{email,password,redirect:false});
        if(result?.error){setStatus('Incorrect credentials or email not verified.');return;}
        const session=await getSession();if(session?.user?.id)router.replace('/workspace');else setStatus('Could not start your session. Please try again.');
      }else if(flow==='signup'){
        const response=await fetch('/api/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,password})});const data=await response.json();
        if(!response.ok){setStatus(data.error||'Could not create account.');return;}
        setPassword('');setFlow('signin');setStatus(data.emailDeliveryFailed?'Account created, but email delivery failed. Use Resend verification below.':'Account created. Check your email for a verification link, then sign in.');
      }else if(flow==='forgot'){
        const response=await fetch('/api/request-account-email',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,purpose:'reset'})});const data=await response.json();setStatus(response.ok?data.message:data.error||'Could not send a link.');
      }else{
        const response=await fetch('/api/reset-password',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token,password})});const data=await response.json();if(!response.ok){setStatus(data.error||'Could not reset password.');return;}setPassword('');setToken('');setFlow('signin');setStatus('Password updated. Sign in with your new password.');
      }
    }catch{setStatus('Something went wrong. Please try again.');}finally{setBusy(false);}
  }
  async function resend(){if(!email.trim()){setStatus('Enter your email first.');return;}setBusy(true);try{const response=await fetch('/api/request-account-email',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,purpose:'verify'})});const data=await response.json();setStatus(response.ok?data.message:data.error||'Could not send a link.');}catch{setStatus('Could not send a link.');}finally{setBusy(false);}}
  function changeFlow(next:Flow){setFlow(next);setStatus('');setPassword('');}
  return <main className="login-page"><section className="login-story"><div className="login-brand"><span className="brand-mark"><Sparkles size={20}/></span><span>shortlist<span className="brand-light">studio</span></span></div><div className="login-story-content"><span className="eyebrow">YOUR RECRUITER WORKSPACE</span><h1>Find the people<br/><em>worth meeting.</em></h1><p>Turn a job description and a batch of resumes into a clear shortlist, with evidence behind every recommendation.</p><div className="login-features"><div><Users size={19}/><span>Compare candidates against the role</span></div><div><CheckCircle2 size={19}/><span>Review the reasons, then make the call</span></div><div><FileText size={19}/><span>Draft a job post ready to share</span></div></div></div><small>Human first hiring. Your decisions stay yours.</small></section><section className="login-side"><div className="login-card"><span className="login-icon"><LockKeyhole size={21}/></span><span className="eyebrow">SECURE ACCESS</span><h2>{flow==='signin'?'Welcome back':flow==='signup'?'Create your account':flow==='forgot'?'Reset your password':'Choose a new password'}</h2><p>{flow==='signin'?'Sign in to open your private recruiter workspace.':flow==='signup'?'We’ll email you a link to verify your account.':flow==='forgot'?'We’ll send a reset link if this email has an account.':'Use a password with at least 12 characters.'}</p><form onSubmit={e=>{e.preventDefault();submit();}}>{flow!=='reset'&&<label>Email address<input type="email" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email" required placeholder="you@company.com"/></label>}{flow!=='forgot'&&<label>{flow==='reset'?'New password':'Password'}<input type="password" value={password} onChange={e=>setPassword(e.target.value)} autoComplete={flow==='signin'?'current-password':'new-password'} minLength={flow==='signin'?undefined:12} required placeholder={flow==='signin'?'Enter your password':'At least 12 characters'}/></label>}<button className="login-submit" disabled={busy||(!email&&flow!=='reset')||(!password&&flow!=='forgot')}>{busy?'Working…':flow==='signin'?'Sign in':flow==='signup'?'Create account':flow==='forgot'?'Send reset link':'Update password'} <ArrowRight size={17}/></button></form>{flow==='signin'&&<><button className="login-google" disabled={!googleEnabled||busy} onClick={()=>signIn('google',{callbackUrl:'/workspace'})}><span className="google-mark">G</span> Continue with Google</button>{googleEnabled===false&&<small className="google-note">Google sign-in is temporarily unavailable.</small>}</>}{status&&<div className="login-status" role="status">{status}</div>}<div className="login-links">{flow==='signin'?<><button onClick={()=>changeFlow('signup')}>Create an account</button><button onClick={()=>changeFlow('forgot')}>Forgot password?</button><button onClick={resend}>Resend verification</button></>:<button onClick={()=>changeFlow('signin')}>Back to sign in</button>}</div><div className="legal-links"><Link href="/privacy">Privacy Policy</Link><Link href="/terms">Terms of Service</Link></div></div></section></main>;
}
