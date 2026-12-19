import type { NextAuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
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
      if (!rows[0] || !(await compare(password, rows[0].password_hash)) || !rows[0].email_verified_at) return null;
      return { id: rows[0].id, email: rows[0].email, sessionVersion: rows[0].session_version };
    },
  })],
  callbacks: {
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
