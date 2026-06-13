// ===========================================================================
// MAGIC-LINK AUTH SCAFFOLD  (Milestone 1)
//
// This is intentionally a structured skeleton, not a wired provider, because
// magic-link sending needs a transactional email account that isn't set up yet
// (open item Q1 — recommendation: Resend). The board runs without auth while
// AUTH_ENABLED is false so development isn't blocked.
//
// TO GO LIVE:
//   1. Pick the email provider (recommend Resend) and set its API key in env.
//   2. `npm i next-auth` and replace this file with a NextAuth config using the
//      Email provider (magic link). Sketch below.
//   3. Set AUTH_ENABLED=true and add middleware.ts (sketch below) to gate routes.
//   4. Allowlist (Q2 = strict allowlist) is enforced in `signIn` callback.
// ===========================================================================

import { RULES } from "@/lib/ghl/config";

/** Q2: strict allowlist. Seeded from onboarding; move to env or a DB later. */
export const ALLOWLIST = (process.env.AUTH_ALLOWLIST ??
  "denzil@economyaiagency.com,william@economyaiagency.com")
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

export const AUTH_ENABLED = process.env.AUTH_ENABLED === "true";

export function isAllowed(email?: string | null): boolean {
  return !!email && ALLOWLIST.includes(email.toLowerCase());
}

/*  --- NextAuth sketch (drop in once next-auth + an email provider are added) ---

import NextAuth from "next-auth";
import EmailProvider from "next-auth/providers/email";

export const { handlers, auth } = NextAuth({
  session: { strategy: "jwt", maxAge: RULES.sessionMaxAgeSeconds }, // Q3: 7 days
  providers: [
    EmailProvider({
      server: { host: process.env.EMAIL_SERVER_HOST, port: 587,
        auth: { user: process.env.EMAIL_SERVER_USER, pass: process.env.EMAIL_SERVER_PASSWORD } },
      from: process.env.EMAIL_FROM, // e.g. "Funnel <login@economyaiagency.com>"
    }),
  ],
  callbacks: {
    async signIn({ user }) { return isAllowed(user.email); }, // Q2 enforced here
  },
});

// middleware.ts:
//   export { auth as middleware } from "@/lib/auth/auth";
//   export const config = { matcher: ["/((?!api/health|_next|favicon).*)"] };
*/

// Keep RULES referenced so the session-length decision stays visible to readers.
export const SESSION_MAX_AGE_SECONDS = RULES.sessionMaxAgeSeconds;
