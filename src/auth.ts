import NextAuth, { type NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { store } from "@/lib/store";
import { count } from "@/lib/telemetry";

/** Local-only demo sign-in so the app can be tried without Google credentials. Never enabled in production. */
export const demoLoginEnabled = process.env.NODE_ENV !== "production" && process.env.AUTH_DEMO === "1";

const providers: NextAuthConfig["providers"] = [Google];
if (demoLoginEnabled) {
  providers.push(
    Credentials({
      id: "demo",
      name: "Demo",
      credentials: {},
      authorize: async () => ({ id: "demo", email: "demo@globetrotted.local", name: "Demo Traveler", image: null }),
    }),
  );
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers,
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 30 },
  pages: { signIn: "/", error: "/" },
  callbacks: {
    async jwt({ token, account, profile, user }) {
      // First sign-in for this token: create / refresh our own user record.
      if (account) {
        const sub = account.provider === "google" ? `google:${profile?.sub ?? account.providerAccountId}` : `demo:${user?.id}`;
        const { user: u, created } = await store().upsertGoogleUser({
          sub,
          email: profile?.email ?? user?.email ?? "",
          name: profile?.name ?? user?.name ?? "Traveler",
          image: (profile as { picture?: string } | undefined)?.picture ?? user?.image ?? null,
        });
        token.uid = u.id;
        count("signIns", 1, { provider: account.provider, new_user: String(created) });
        if (created) await store().bumpTotals({ travelers: 1 });
      }
      return token;
    },
    async session({ session, token }) {
      if (token.uid) session.user.id = token.uid as string;
      return session;
    },
  },
});
