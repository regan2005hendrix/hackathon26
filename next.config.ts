import type { NextConfig } from 'next';
const nextConfig: NextConfig = {
  async headers(){return [{source:'/:path*',headers:[
    {key:'X-Content-Type-Options',value:'nosniff'},
    {key:'X-Frame-Options',value:'DENY'},
    {key:'Referrer-Policy',value:'strict-origin-when-cross-origin'},
    {key:'Permissions-Policy',value:'camera=(), microphone=(), geolocation=()'},
  ]}];},
  serverExternalPackages: ['pdfjs-dist'],
  outputFileTracingIncludes: {
    '/api/analyze': ['./node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs'],
  },
};
export default nextConfig;
