import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { bearer } from "better-auth/plugins";
import { db, schema } from "@/db";
import { APP_ORIGIN } from "@/lib/site";
import { sendPasswordReset } from "@/server/email";
import { allow } from "@/server/limit";

const MAX_NAME = 80;
/** Names have a sensible length, and Keizoku has no profile pictures, so nobody can store megabytes in either. */
function checkProfile<T extends { name?: unknown; image?: unknown }>(u: T): T {
  if (u.name !== undefined && (typeof u.name !== "string" || u.name.length > MAX_NAME)) {
    throw new APIError("BAD_REQUEST", { message: `Keep your name under ${MAX_NAME} characters.` });
  }
  return "image" in u ? { ...u, image: null } : u;
}

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: { user: schema.user, session: schema.session, account: schema.account, verification: schema.verification, rateLimit: schema.rateLimit },
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    maxPasswordLength: 128,
    disableSignUp: process.env.DISABLE_SIGNUP === "true",
    // Forgot password: an emailed link to /reset-password (valid 1 hour); a reset signs out every device.
    sendResetPassword: async ({ user, url }) => {
      await sendPasswordReset(user.email, url);
    },
    resetPasswordTokenExpiresIn: 60 * 60,
    revokeSessionsOnPasswordReset: true,
  },
  // Deleting an account needs its password; every row of the person's data cascades with it.
  user: { deleteUser: { enabled: true } },
  databaseHooks: {
    user: {
      create: { before: async (u) => ({ data: checkProfile(u) }) },
      update: { before: async (u) => ({ data: checkProfile(u) }) },
    },
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      // better-auth skips the password for a session under a day old; deleting everything always needs it here.
      if (ctx.path === "/delete-user" && !ctx.body?.password) {
        throw new APIError("BAD_REQUEST", { message: "Type your password to confirm." });
      }
      if (ctx.path === "/sign-in/email" && typeof ctx.body?.email === "string") {
        if (!(await allow("signIn", ctx.body.email.trim().toLowerCase().slice(0, 254)))) {
          throw new APIError("TOO_MANY_REQUESTS", { message: "Too many tries for this account. Wait an hour, or reset your password." });
        }
      }
    }),
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30 days
    updateAge: 60 * 60 * 24,
  },
  // Kept in the database so the limit holds across serverless instances; sign-in and sign-up get a tighter one.
  rateLimit: {
    enabled: true,
    window: 60,
    max: 30,
    storage: "database",
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
      "/sign-up/email": { window: 60, max: 3 },
      "/request-password-reset": { window: 300, max: 3 },
      "/forget-password": { window: 300, max: 3 },
      "/delete-user": { window: 60, max: 5 },
    },
  },
  advanced: { useSecureCookies: process.env.NODE_ENV === "production" },
  // The Android app runs from https://localhost and signs in with a bearer token instead of cookies.
  trustedOrigins: [APP_ORIGIN],
  plugins: [bearer(), nextCookies()], // nextCookies must stay last
});
