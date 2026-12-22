import { api, OFFLINE } from "./data/remote";
import { update } from "./state";

/**
 * The app's sign-in, with the same call shapes as the website's `@/lib/auth-client`. It talks to the
 * server's better-auth endpoints and keeps the bearer token (and who signed in) instead of a cookie.
 */

type AuthResult = { data: { user: { name: string; email: string } } | null; error: { message: string } | null };

async function authPost(path: string, body: unknown): Promise<AuthResult> {
  let res: Response;
  try {
    res = await api(`/api/auth/${path}`, { method: "POST", body: JSON.stringify(body) });
  } catch (err) {
    return { data: null, error: { message: (err as Error)?.message || OFFLINE } };
  }
  const json = (await res.json().catch(() => null)) as { token?: string; user?: { name: string; email: string }; message?: string } | null;
  if (!res.ok || !json?.user) return { data: null, error: { message: json?.message ?? "Could not sign you in" } };
  const token = res.headers.get("set-auth-token") ?? json.token ?? null;
  if (!token) return { data: null, error: { message: "Signed in, but the server sent no session. Try again." } };
  await update({ token, user: { name: json.user.name, email: json.user.email } });
  return { data: { user: json.user }, error: null };
}

export const signIn = {
  email: (input: { email: string; password: string }) => authPost("sign-in/email", input),
};

export const signUp = {
  email: (input: { email: string; password: string; name: string }) => authPost("sign-up/email", input),
};

/** Ends the session on the server (best effort) and forgets it here. */
export async function signOut() {
  await api("/api/auth/sign-out", { method: "POST", body: "{}" }).catch(() => undefined);
  await update({ token: null, user: null });
}

/** Deletes the account with its password (better-auth's delete-user). Every row of the person's data goes with it. */
export async function deleteAccount(password: string): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const res = await api("/api/auth/delete-user", { method: "POST", body: JSON.stringify({ password }) });
    const json = (await res.json().catch(() => null)) as { message?: string } | null;
    if (!res.ok) return { ok: false, error: json?.message ?? "Couldn't delete the account." };
    await update({ token: null, user: null });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: (err as Error)?.message || OFFLINE };
  }
}
