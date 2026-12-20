import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import { betterAuth } from "better-auth";

import { db } from "../db/db.js";
import * as schema from "../db/schema.js";
import { requireEnv } from "./env.js";

const isProduction = process.env.NODE_ENV === "production";

export const auth = betterAuth({
  appName: "Shortly",
  secret: requireEnv("BETTER_AUTH_SECRET"),
  baseURL: requireEnv("BETTER_AUTH_URL"),

  // The frontend runs on a different origin, so better-auth must trust it,
  // otherwise its requests are rejected (CSRF protection). This also allows
  // the frontend to pass full callbackURL / redirectTo links to its pages.
  trustedOrigins: [requireEnv("FRONTEND_URL")],

  database: drizzleAdapter(db, {
    provider: "pg",
    // Pass the tables explicitly so the adapter finds user, session,
    // account and verification by name.
    schema,
    // Multi-row writes (sign-up creates a user AND an account) all succeed
    // or all roll back. Possible because db.ts uses neon-serverless.
    transaction: true,
  }),

  // ---------------------------------------------------------------------------
  // Email + password
  // ---------------------------------------------------------------------------
  emailAndPassword: {
    enabled: true,
    // No session until the user clicks the link in the verification email.
    requireEmailVerification: true,
    // After a password reset, sign out every other device.
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      // TODO (next step): send with Resend instead of logging.
      console.log(`[auth] Reset password link for ${user.email}: ${url}`);
    },
  },

  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      // TODO (next step): send with Resend instead of logging.
      console.log(`[auth] Verify email link for ${user.email}: ${url}`);
    },
  },

  // ---------------------------------------------------------------------------
  // OAuth
  // ---------------------------------------------------------------------------
  socialProviders: {
    google: {
      clientId: requireEnv("GOOGLE_CLIENT_ID"),
      clientSecret: requireEnv("GOOGLE_CLIENT_SECRET"),
    },
    github: {
      clientId: requireEnv("GITHUB_CLIENT_ID"),
      clientSecret: requireEnv("GITHUB_CLIENT_SECRET"),
    },
  },

  advanced: {
    // Email sends run after the response is sent, so the response time is
    // the same whether or not an account exists (no email enumeration by
    // timing). Express is a long-running process, so the promise just keeps
    // running in the background (this replaces Next's `after()`).
    backgroundTasks: {
      handler: (promise) => {
        promise.catch((error) => {
          console.error("[auth] Background task failed:", error);
        });
      },
    },

    // In production the frontend and API live on different subdomains
    // (e.g. app.example.com and api.example.com), so the session cookie is
    // set on the shared parent domain. In dev both are on localhost, where
    // cookies already work across ports, so this stays off.
    crossSubDomainCookies: {
      enabled: isProduction,
      domain: process.env.COOKIE_DOMAIN,
    },
  },
});
