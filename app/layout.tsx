import './globals.css';
export const metadata = { title: 'Shortlist Studio | Evidence-led recruiting', description: 'Review PDF and DOCX resumes against a role, build a reasoned shortlist, and draft a job post.', openGraph:{title:'Shortlist Studio',description:'Evidence-led candidate screening and job posting for hiring teams.',url:'https://hackathon26-eight.vercel.app',siteName:'Shortlist Studio',type:'website'} as const };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body>{children}</body></html>; }
