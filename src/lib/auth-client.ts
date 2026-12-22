"use client";
import { createAuthClient } from "better-auth/react";

/**
 * The website's auth calls (cookie session). The Android app swaps this module for a bearer-token one
 * (mobile/src/auth-client.ts), which has only signIn, signUp and signOut: shared screens use just those.
 * `authClient` is for website-only pages (forgot/reset password, delete account, contact).
 */
export const authClient = createAuthClient();

export const signIn = authClient.signIn;
export const signUp = authClient.signUp;

export async function signOut() {
  await authClient.signOut();
}
