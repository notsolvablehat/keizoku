import { ContactForm } from "@/components/contact/contact-form";
import { api, OFFLINE } from "../data/remote";
import { useApp } from "../state";
import { Screen } from "./ui";

/** Settings › Contact: the website's contact form, sent to the Keizoku server (with the token, if signed in). */
export function ContactScreen() {
  const { mode, user } = useApp();
  return (
    <Screen title="Contact us" subtitle="Questions, ideas, a bug? We read every message and reply by email." back={-1}>
      <ContactForm
        source="app"
        defaults={mode === "remote" && user ? { name: user.name, email: user.email } : undefined}
        send={async (body) => {
          try {
            const res = await api("/api/contact", { method: "POST", body: JSON.stringify(body) });
            if (res.ok) return null;
            const json = (await res.json().catch(() => null)) as { error?: string } | null;
            return json?.error ?? "Couldn't send it. Try again in a moment.";
          } catch (err) {
            return (err as Error)?.message || OFFLINE;
          }
        }}
      />
    </Screen>
  );
}
