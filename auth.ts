import NextAuth from "next-auth";
import GitHub from "next-auth/providers/github";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { db } from "@/lib/db";

export function isSignInConfigured() {
 return Boolean(
  process.env.DATABASE_URL?.trim() &&
  process.env.AUTH_SECRET?.trim() &&
  process.env.AUTH_GITHUB_ID?.trim() &&
  process.env.AUTH_GITHUB_SECRET?.trim()
 );
}

export const { handlers, auth, signIn, signOut } = NextAuth({
 adapter: PrismaAdapter(db),
 providers: [GitHub],
 session: { strategy: "database" },
 pages: { signIn: "/login" },
});
