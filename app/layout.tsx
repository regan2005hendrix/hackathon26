import './globals.css';
export const metadata = { title: 'Shortlist Studio', description: 'A clearer way to review candidates' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body>{children}</body></html>; }
