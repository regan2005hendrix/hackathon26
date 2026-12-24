import Link from 'next/link';
import { getServerSession } from 'next-auth';
import { ArrowRight, CheckCircle2, FileText, PhoneCall, Sparkles, Users } from 'lucide-react';
import { authOptions } from '../lib/auth-options';

const steps = [
  { icon: Users, title: 'Screen candidates', description: 'Check each job requirement against excerpts from the resume.' },
  { icon: CheckCircle2, title: 'Build a shortlist', description: 'Save the candidates you want to meet and export your list.' },
  { icon: PhoneCall, title: 'Call prep', description: 'See what to ask and what to listen for. Review a draft summary based on your notes.' },
  { icon: FileText, title: 'Draft a job post', description: 'Edit a posting based on your job description and choose where to share it.' },
];

export default async function Home() {
  const session = await getServerSession(authOptions);
  const signedIn = Boolean(session?.user?.id);
  const destination = signedIn ? '/workspace' : '/login';

  return (
    <main className="public-home">
      <header className="public-header">
        <div className="brand">
          <span className="brand-mark"><Sparkles size={19} /></span>
          <span>shortlist<span className="brand-light">studio</span></span>
        </div>
        <Link href={destination} className="public-login">
          {signedIn ? 'Open workspace' : 'Log in'} <ArrowRight size={16} />
        </Link>
      </header>
      <section className="public-hero">
        <div>
          <span className="public-kicker">FOR HIRING TEAMS</span>
          <h1>Review resumes and know what to ask next.</h1>
          <p>Shortlist Studio compares PDF and DOCX resumes with your job criteria. See where each candidate matches and what to clarify on a screening call.</p>
          <Link href={destination} className="public-cta">
            {signedIn ? 'Open your workspace' : 'Log in to start'} <ArrowRight size={18} />
          </Link>
        </div>
        <div className="public-process" aria-label="How it works">
          {steps.map(({ icon: Icon, title, description }, index) => (
            <div key={title}>
              <span>{String(index + 1).padStart(2, '0')}</span>
              <Icon size={20} aria-hidden="true" />
              <strong>{title}</strong>
              <p>{description}</p>
            </div>
          ))}
        </div>
      </section>
      <footer className="public-footer">
        Human review stays part of every hiring decision.
        <span><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></span>
      </footer>
    </main>
  );
}
