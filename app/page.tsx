'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { getSession } from 'next-auth/react';
export default function Home(){
  const router=useRouter();
  useEffect(()=>{const hash=window.location.hash; if(hash.startsWith('#verify=')||hash.startsWith('#reset=')){router.replace(`/login${hash}`);return;}getSession().then(session=>router.replace(session?.user?.id?'/workspace':'/login')).catch(()=>router.replace('/login'));},[router]);
  return <div className="route-loading">Opening Shortlist Studio…</div>;
}
