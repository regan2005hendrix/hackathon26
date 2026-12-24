import type { Metadata } from 'next';
import Link from 'next/link';
export const metadata: Metadata = { title: 'Terms of Service | Shortlist Studio', description: 'Terms for using Shortlist Studio candidate screening, call preparation, and job posting tools.' };
export default function Terms() {
  return (
    <main className="legal-page">
      <nav><Link href="/">← Shortlist Studio</Link></nav>
      <article>
        <h1>Terms of Service</h1>
        <p className="legal-date">Updated 24 December 2026</p>
        <p>These terms apply to your use of Shortlist Studio. By creating an account or using the service, you agree to them.</p>
        <h2>What the service does</h2>
        <p>Shortlist Studio helps you compare resumes with role criteria, save a shortlist, prepare screening calls, and draft job postings. Scores and AI-generated text are aids for human review. They are not hiring decisions, guarantees of candidate suitability, or legal advice. You are responsible for reviewing outputs and complying with employment and privacy laws.</p>
        <h2>Your responsibilities</h2>
        <p>Only upload resumes and personal information that you are authorized to process. Keep your account secure, use the service lawfully, and do not use it to discriminate or make decisions solely from an automated score. You are responsible for obtaining any necessary notices or consent from candidates.</p>
        <h2>Accounts and content</h2>
        <p>You retain responsibility for the job descriptions, resumes, call notes, and other content you submit. You give us permission to process that content only as needed to provide the service, including processing by the service providers described in our <Link href="/privacy">Privacy Policy</Link>. You may request account and saved-data deletion using the contact below.</p>
        <h2>Call prep</h2>
        <p>You lead the call and choose which questions to ask. Suggested questions draw on the role and limited resume excerpts. Keep questions and notes relevant to the role. Check the draft summary against your notes, correct any errors, and approve it before sharing.</p>
        <h2>Job posting</h2>
        <p>Generated job posts are drafts for your review. The app suggests external platforms and may open their posting pages, but it does not submit a listing to those platforms on your behalf. Their own terms apply when you use them.</p>
        <h2>Availability and limitations</h2>
        <p>The service is provided as available. We may correct errors, change features, or suspend misuse. To the extent allowed by law, we do not guarantee uninterrupted operation or the accuracy of AI output.</p>
        <h2>Contact</h2>
        <p>For questions or requests, email <a href="mailto:regan2005hendrix@gmail.com">regan2005hendrix@gmail.com</a>.</p>
      </article>
      <footer><Link href="/privacy">Privacy Policy</Link><Link href="/">Home</Link></footer>
    </main>
  );
}
