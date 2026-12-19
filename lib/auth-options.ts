import type { NextAuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import GoogleProvider from 'next-auth/providers/google';
import { compare } from 'bcryptjs';
import { db } from './db';

export const authOptions: NextAuthOptions = {
  pages: { signIn: '/login', error: '/login' },
  session: { strategy: 'jwt', maxAge: 7 * 24 * 60 * 60 },
  secret: process.env.NEXTAUTH_SECRET,
  providers: [CredentialsProvider({
    name: 'Email and password',
    credentials: { email: { label: 'Email', type: 'email' }, password: { label: 'Password', type: 'password' } },
    async authorize(credentials) {
      const email = credentials?.email?.trim().toLowerCase();
      const password = credentials?.password;
      if (!email || !password) return null;
      const limit=await db().query<{attempts:number}>(`insert into login_rate_limits(email,window_start,attempts) values($1,now(),1)
        on conflict(email) do update set
        attempts=case when login_rate_limits.window_start < now()-interval '15 minutes' then 1 else login_rate_limits.attempts+1 end,
        window_start=case when login_rate_limits.window_start < now()-interval '15 minutes' then now() else login_rate_limits.window_start end
        returning attempts`,[email]);
      if(limit.rows[0].attempts>10)return null;
      const { rows } = await db().query<{ id: string; email: string; password_hash: string; email_verified_at: string|null; session_version: number }>('select id,email,password_hash,email_verified_at,session_version from recruiter_users where email=$1', [email]);
      if (!rows[0] || !rows[0].password_hash || !(await compare(password, rows[0].password_hash)) || !rows[0].email_verified_at) return null;
      await db().query('delete from login_rate_limits where email=$1',[email]);
      return { id: rows[0].id, email: rows[0].email, sessionVersion: rows[0].session_version };
    },
  }), ...(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET ? [GoogleProvider({clientId:process.env.GOOGLE_CLIENT_ID,clientSecret:process.env.GOOGLE_CLIENT_SECRET})] : [])],
  callbacks: {
    async signIn({user,account,profile}){
      if(account?.provider!=='google')return true;
      const email=user.email?.trim().toLowerCase();
      if(!email || (profile as {email_verified?:boolean}|undefined)?.email_verified!==true)return false;
      const {rows}=await db().query<{id:string;session_version:number}>(`insert into recruiter_users(id,email,password_hash,email_verified_at,display_name)
        values($1,$2,null,now(),$3) on conflict(email) do update set
        email_verified_at=now(),display_name=coalesce(recruiter_users.display_name,excluded.display_name)
        returning id,session_version`,[crypto.randomUUID(),email,user.name?.slice(0,80)||null]);
      user.id=rows[0].id;
      user.sessionVersion=rows[0].session_version;
      return true;
    },
    async jwt({ token, user }) {
      if (user) { token.sub = user.id; token.sessionVersion = user.sessionVersion; }
      else if (token.sub) {
        const { rows } = await db().query<{session_version:number}>('select session_version from recruiter_users where id=$1', [token.sub]);
        if (!rows[0] || rows[0].session_version !== token.sessionVersion) token.sub = '';
      }
      return token;
    },
    async session({ session, token }) { if (session.user) session.user.id = token.sub || ''; return session; },
  },
};
