"use client";

import { MailCheck } from "@/components/pixel/icons";
import { useState } from "react";
import { Alert } from "@/components/arc/alert/alert";
import { Button } from "@/components/arc/button/button";
import { ChipGroup } from "@/components/arc/chip-group/chip-group";
import { Input } from "@/components/arc/input/input";
import { CONTACT_TOPICS, TOPIC_LABELS, contactSchema, type ContactTopic } from "@/lib/contact";

const TOPIC_OPTIONS = CONTACT_TOPICS.map((t) => ({ value: t, label: TOPIC_LABELS[t] }));

/**
 * The contact form. `send` posts it (the website to its own /api/contact; the app can post to the
 * server with its token) and returns an error to show, or null when it went through.
 */
export function ContactForm({
  source,
  defaults,
  send,
  onSent,
}: {
  source: "website" | "app";
  defaults?: { name?: string; email?: string };
  send: (body: unknown) => Promise<string | null>;
  onSent?: () => void;
}) {
  const [topic, setTopic] = useState<ContactTopic>("Help");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  if (sent) {
    return (
      <div role="status" className="rounded-[20px] border border-(--border) bg-(--surface) p-6">
        <MailCheck size={28} strokeWidth={1.75} className="text-(--accent)" aria-hidden="true" />
        <p className="mt-3! mb-0! text-[17px] font-medium text-(--foreground)">Thanks, your message is in.</p>
        <p className="mt-1! mb-0! text-[15px] text-(--text-secondary)">We read every one and reply by email, usually within a couple of days.</p>
      </div>
    );
  }

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const body = {
      name: String(f.get("name") ?? ""),
      email: String(f.get("email") ?? "").trim(),
      topic,
      message: String(f.get("message") ?? ""),
      source,
      company: String(f.get("company") ?? ""),
    };
    const check = contactSchema.safeParse(body);
    if (!check.success) return setError(check.error.issues[0]?.message ?? "Check the form and try again.");
    setBusy(true);
    setError(null);
    const err = await send(body);
    setBusy(false);
    if (err) return setError(err);
    setSent(true);
    onSent?.();
  };

  return (
    <form onSubmit={onSubmit} className="relative grid gap-5" noValidate>
      <Input label="Your name" name="name" autoComplete="name" maxLength={100} required defaultValue={defaults?.name ?? ""} />
      <Input
        label="Email"
        name="email"
        type="email"
        inputMode="email"
        autoComplete="email"
        maxLength={254}
        required
        defaultValue={defaults?.email ?? ""}
        description="We'll reply here."
      />
      <div className="grid gap-2">
        <span className="text-sm font-medium text-(--foreground)">What&apos;s it about?</span>
        <ChipGroup
          label="What's it about?"
          options={TOPIC_OPTIONS}
          value={[topic]}
          onValueChange={(v) => {
            const next = v[v.length - 1];
            if (next) setTopic(next as ContactTopic);
          }}
        />
      </div>
      <label className="grid gap-2">
        <span className="text-sm font-medium text-(--foreground)">Message</span>
        <textarea
          name="message"
          required
          rows={6}
          maxLength={4000}
          placeholder={topic === "Bug" ? "What happened, and what did you expect? Which screen were you on?" : "Write to us…"}
          className="min-h-36 rounded-[var(--radius-control)] border border-(--border-strong) bg-(--surface) px-3.5 py-3 text-base text-(--foreground) outline-none focus:border-(--accent)"
        />
      </label>
      {/* Hidden from people; bots fill it in (see /api/contact). */}
      <input type="text" name="company" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 opacity-0" />
      {error && <Alert tone="danger" title={error} />}
      <div>
        <Button type="submit" variant="accent" size="lg" loading={busy} className="w-full sm:w-auto">
          Send message
        </Button>
      </div>
    </form>
  );
}
