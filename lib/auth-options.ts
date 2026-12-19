import type { NextAuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import GoogleProvider from 'next-auth/providers/google';
import { compare } from 'bcryptjs';
import { db } from './db';

export const authOptions: NextAuthOptions = {
  session: { strategy: 'jwt', maxAge: 7 * 24 * 60 * 60 },
  secret: process.env.NEXTAUTH_SECRET,
  providers: [CredentialsProvider({
    name: 'Email and password',
    credentials: { email: { label: 'Email', type: 'email' }, password: { label: 'Password', type: 'password' } },
    async authorize(credentials) {
      const email = credentials?.email?.trim().toLowerCase();
      const password = credentials?.password;
      if (!email || !password) return null;
      const { rows } = await db().query<{ id: string; email: string; password_hash: string; email_verified_at: string|null; session_version: number }>('select id,email,password_hash,email_verified_at,session_version from recruiter_users where email=$1', [email]);
      if (!rows[0] || !rows[0].password_hash || !(await compare(password, rows[0].password_hash)) || !rows[0].email_verified_at) return null;
      return { id: rows[0].id, email: rows[0].email, sessionVersion: rows[0].session_version };
    },
  }), ...(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET ? [GoogleProvider({clientId:process.env.GOOGLE_CLIENT_ID,clientSecret:process.env.GOOGLE_CLIENT_SECRET})] : [])],
  callbacks: {
    async signIn({user,account,profile}){
      if(account?.provider!=='google')return true;
      const email=user.email?.trim().toLowerCase();
      if(!email || (profile as {email_verified?:boolean}|undefined)?.email_verified!==true)return false;
      const {rows}=await db().query<{id:string}>(`insert into recruiter_users(id,email,password_hash,email_verified_at)
        values($1,$2,null,now()) on conflict(email) do update set email_verified_at=now()
        returning id`,[crypto.randomUUID(),email]);
      user.id=rows[0].id;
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
