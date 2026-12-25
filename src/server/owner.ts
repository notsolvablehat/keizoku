import "server-only";
import { getSessionUser } from "./session";

/**
 * Whoever reads the contact messages: the account ids in OWNER_USER_IDS (comma-separated). Ids and not
 * emails, because sign-up doesn't prove an email is yours: anyone could register the owner's address first.
 */
export function isOwner(userId: string): boolean {
  return (process.env.OWNER_USER_IDS ?? "").split(",").map((e) => e.trim()).filter(Boolean).includes(userId);
}

/** The signed-in owner, or null for anyone else (signed out included). */
export async function getOwner() {
  const user = await getSessionUser();
  return user && isOwner(user.id) ? user : null;
}
