import Link from 'next/link';
import { getServerSession } from 'next-auth';
import { ArrowRight, CheckCircle2, FileText, Sparkles, Users } from 'lucide-react';
import { authOptions } from '../lib/auth-options';
export default async function Home(){
  const session=await getServerSession(authOptions);
  const destination=session?.user?.id?'/workspace':'/login';
  return <main className="public-home"><header className="public-header"><div className="brand"><span className="brand-mark"><Sparkles size={19}/></span><span>shortlist<span className="brand-light">studio</span></span></div><Link href={destination} className="public-login">{session?.user?.id?'Open workspace':'Log in'} <ArrowRight size={16}/></Link></header><section className="public-hero"><div><span className="public-kicker">FOR HIRING TEAMS</span><h1>Review resumes with evidence, then decide who to meet.</h1><p>Shortlist Studio compares a batch of PDF or DOCX resumes with your job criteria, shows why each candidate matches, and keeps your shortlist in one place.</p><Link href={destination} className="public-cta">{session?.user?.id?'Open your workspace':'Log in to start'} <ArrowRight size={18}/></Link></div><div className="public-process" aria-label="How it works"><div><span>01</span><Users size={20}/><strong>Screen candidates</strong><p>Upload resumes and review role-specific evidence.</p></div><div><span>02</span><CheckCircle2 size={20}/><strong>Build a shortlist</strong><p>Compare the strongest matches and save your decisions.</p></div><div><span>03</span><FileText size={20}/><strong>Draft a job post</strong><p>Turn the role into an editable posting and choose where to share it.</p></div></div></section><footer className="public-footer">Human review stays part of every hiring decision.</footer></main>;
}
