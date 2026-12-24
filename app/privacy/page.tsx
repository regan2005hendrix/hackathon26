import type { Metadata } from 'next';
import Link from 'next/link';
export const metadata: Metadata = { title: 'Privacy Policy | Shortlist Studio', description: 'How Shortlist Studio handles recruiter accounts, resumes, screening call notes, and AI processing.' };
export default function Privacy() {
  return (
    <main className="legal-page">
      <nav><Link href="/">← Shortlist Studio</Link></nav>
      <article>
        <h1>Privacy Policy</h1>
        <p className="legal-date">Updated 24 December 2026</p>
        <p>Shortlist Studio helps recruiters review resumes, prepare screening calls, and draft job postings. This policy describes the information the app uses and how to contact us.</p>
        <h2>Information we collect</h2>
        <p>When you create an account, we store your email address, a password hash if you use email sign-in, verification status, and any name or profile photo you add. If you sign in with Google, we receive your Google account email and name to identify your account. We do not receive your Google password.</p>
        <p>Each hiring session stores the job description, criteria, candidate reviews, resume excerpts, shortlist decisions, and job post drafts. We extract text from uploaded PDFs and DOCX files for analysis. We do not store the original files in the account database.</p>
        <p>When you use Call prep, we store your saved guides, typed notes, and summaries with the candidate’s review in that hiring session. Call prep does not record calls.</p>
        <h2>How we use information</h2>
        <p>We use account details to authenticate you and send verification or password-reset emails. We send relevant role details, criteria, or extracted resume text to Google Gemini when you request a role draft, criteria, candidate analysis, or a job post.</p>
        <p>To generate a call guide, we send Gemini the role details and saved screening evidence, including relevant resume excerpts. When you request a summary, we send Gemini your typed call notes. Include only the information needed for the role and check the draft against your notes before sharing it.</p>
        <h2>Service providers</h2>
        <p>Vercel hosts the website, Prisma Postgres stores account and workspace data, Google provides sign-in and Gemini AI, and Gmail SMTP sends account emails. These providers process information needed to operate the service under their own terms and privacy practices. We do not sell personal information.</p>
        <h2>Security and retention</h2>
        <p>Account passwords are stored as hashes, and access to saved work requires authentication. We retain account and saved workspace information while the account is in use. You can ask us to delete your account and its saved data by emailing the address below. We may retain limited information where required for security or legal reasons.</p>
        <h2>Your choices</h2>
        <p>You can edit your name and photo in Profile. Archiving a hiring session keeps its data. Deleting a session removes its saved reviews and associated call prep data. You can stop using Google sign-in through your Google account permissions. For account access, correction, or deletion requests, contact <a href="mailto:regan2005hendrix@gmail.com">regan2005hendrix@gmail.com</a>.</p>
        <h2>Changes</h2>
        <p>We may update this policy as the app changes. The updated version will appear at this URL with a new date.</p>
      </article>
      <footer><Link href="/terms">Terms of Service</Link><Link href="/">Home</Link></footer>
    </main>
  );
}
