import "server-only";

/**
 * Sends an email through Resend's HTTP API (no SDK needed). Needs RESEND_API_KEY and EMAIL_FROM
 * (e.g. "Keizoku <hello@your-domain>", on a domain verified in Resend). Without a key, development
 * prints the email to the server log instead; production refuses, so nothing fails silently.
 */
export async function sendEmail(to: string, subject: string, text: string, html: string) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) {
    if (process.env.NODE_ENV !== "production") {
      console.info(`[email to ${to}] ${subject}\n${text}`);
      return;
    }
    throw new Error("Email isn't set up: add RESEND_API_KEY and EMAIL_FROM");
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to, subject, text, html }),
  });
  if (!res.ok) throw new Error(`Resend refused the email (${res.status}): ${await res.text().catch(() => "")}`);
}

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** The password-reset email: plain, with one link. Lime button on charcoal, like the app. */
export async function sendPasswordReset(to: string, url: string) {
  // No name in it: whoever signed up chose the name, and it may not be the person who owns this address.
  const hi = "Hi,";
  const text = `${hi}\n\nSomeone (hopefully you) asked to reset your Keizoku password. Open this link to choose a new one:\n\n${url}\n\nThe link works for one hour. If you didn't ask for this, ignore this email: your password stays the same.\n\nKeizoku`;
  const html = `<div style="font-family:system-ui,sans-serif;font-size:15px;line-height:1.6;color:#18181b;max-width:480px">
<p>${escape(hi)}</p>
<p>Someone (hopefully you) asked to reset your Keizoku password.</p>
<p><a href="${escape(url)}" style="display:inline-block;background:#141414;color:#c6f432;text-decoration:none;font-weight:600;padding:12px 20px;border-radius:999px">Choose a new password</a></p>
<p style="color:#6b6b73;font-size:13px">The link works for one hour. If you didn't ask for this, ignore this email: your password stays the same.</p>
<p>Keizoku</p></div>`;
  await sendEmail(to, "Reset your Keizoku password", text, html);
}
