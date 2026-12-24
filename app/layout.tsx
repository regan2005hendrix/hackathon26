import type { Metadata } from 'next';
import './globals.css';

const description = 'Screen PDF and DOCX resumes, build a shortlist, prepare screening calls, review call summaries, and draft job posts.';

export const metadata: Metadata = {
  title: 'Shortlist Studio | Evidence-led recruiting',
  description,
  openGraph: {
    title: 'Shortlist Studio',
    description,
    url: 'https://hackathon26-eight.vercel.app',
    siteName: 'Shortlist Studio',
    type: 'website',
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body>{children}</body></html>; }
