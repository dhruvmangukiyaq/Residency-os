import type { NextAuthConfig } from "next-auth";

/** Edge-safe part of the Auth.js config (used by middleware). */
export const authConfig = {
  pages: { signIn: "/login" },
  session: { strategy: "jwt" },
  providers: [],
  callbacks: {
    authorized({ auth, request }) {
      const loggedIn = !!auth?.user;
      const { pathname } = request.nextUrl;
      const isAuthPage = pathname === "/login" || pathname === "/register";
      if (isAuthPage) {
        return loggedIn ? Response.redirect(new URL("/", request.nextUrl)) : true;
      }
      return loggedIn; // false → redirect to /login
    },
    jwt({ token, user }) {
      if (user?.id) token.uid = user.id;
      return token;
    },
    session({ session, token }) {
      if (typeof token.uid === "string") session.user.id = token.uid;
      return session;
    },
  },
} satisfies NextAuthConfig;
