import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = {
  title: "Terms of use",
  description: "The plain terms for using Keizoku: it's free, provided as-is, and you can delete your account at any time.",
  alternates: { canonical: "/terms" },
};

/** Terms of use for the website and the Android app. Keep them short, plain and true to how Keizoku works. */
export default function TermsPage() {
  return (
    <LegalPage title="Terms of use" updated="22 December 2026">
      <p>
        These terms cover the Keizoku website and the Android app. By using Keizoku you agree to them. They&apos;re
        short, and written to be read.
      </p>

      <h2>Who runs Keizoku</h2>
      <p>
        Keizoku is run by an independent developer in India. You can reach them on the{" "}
        <Link href="/contact">contact page</Link>.
      </p>

      <h2>It&apos;s free</h2>
      <p>
        Keizoku costs nothing to use. There are no ads and no paid plans. If that ever changes, you&apos;ll be told
        before anything is charged, and nothing you already have will be held back.
      </p>

      <h2>It&apos;s a tool, not advice</h2>
      <p>
        Keizoku helps you keep track of your habits and your screen time goals. It isn&apos;t medical, health or
        professional advice. How you use it, and what you change in your life, is up to you.
      </p>

      <h2>Your part</h2>
      <p>
        You&apos;re responsible for what you enter and for keeping your password safe. Please don&apos;t use Keizoku
        to break the law, to attack or overload the service, or to get into anyone else&apos;s account.
      </p>

      <h2>Provided as-is</h2>
      <p>
        Keizoku is provided as-is, without any promise that it will be free of mistakes or always available. The
        website may be down for maintenance or because of problems outside the developer&apos;s control. Reminders
        run on your phone, and Android may delay or skip them (for example, to save battery).
      </p>
      <p>
        As far as the law allows, the developer isn&apos;t liable for losses that come from using Keizoku or from not
        being able to use it.
      </p>

      <h2>Your data</h2>
      <p>
        What you enter belongs to you. The <Link href="/privacy">privacy policy</Link> says what Keizoku keeps,
        where, and who else handles it. In the app&apos;s phone mode, your data stays on your phone and never reaches
        Keizoku&apos;s servers.
      </p>

      <h2>Ending things</h2>
      <p>
        You can stop using Keizoku at any time and <Link href="/delete-account">delete your account</Link>, which
        removes everything in it. An account used to abuse the service may be suspended or deleted. If Keizoku ever
        shuts down, the aim is to give notice first.
      </p>

      <h2>Law</h2>
      <p>These terms are governed by the laws of India.</p>

      <h2>Changes</h2>
      <p>
        If these terms change, the new version will be posted here with a new date. Big changes will also be
        mentioned on the website or in the app.
      </p>
    </LegalPage>
  );
}
