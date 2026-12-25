import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal/legal-page";
import { CONTACT_EMAIL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "What Keizoku keeps, where it keeps it, and what it never does: no ads, no trackers, no selling your data.",
  alternates: { canonical: "/privacy" },
};

/** The privacy policy, for the website and the Android app (Google Play links here). Keep it true to the code. */
export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy" updated="25 December 2026">
      <p>
        Keizoku is a habit tracker. You add your habits, tick them off each day, and it keeps your streak. This page
        says what Keizoku keeps, where, and what it never does. It covers the website and the Android app.
      </p>

      <h2>The short version</h2>
      <ul>
        <li><strong>No ads, no trackers, no analytics tools.</strong></li>
        <li><strong>Your data is never sold</strong> or shared for marketing.</li>
        <li>
          If you set an app quota and allow it, the Android app counts <strong>how long those apps are open</strong>.
          It never sees what you do inside them.
        </li>
        <li>Keizoku never reads your contacts, photos, messages or location.</li>
        <li>In the app you can keep everything <strong>on your phone only</strong>, with no account at all.</li>
        <li>You can delete your account and all of its data at any time.</li>
      </ul>

      <h2>Where your data lives</h2>
      <p>
        <strong>On your phone (the app&apos;s phone mode).</strong> Your habits, goals, check-ins, app quotas and
        counted minutes are stored inside the app on your phone. They are not sent to Keizoku&apos;s servers. Uninstalling the app removes them.
      </p>
      <p>
        <strong>On Keizoku&apos;s servers (the website, and the app when you sign in).</strong> When you create an
        account, Keizoku stores:
      </p>
      <ul>
        <li>your name and email address, and your password, which is stored only as a secure hash;</li>
        <li>your habits: their names, the full version and the minimum, which days they&apos;re for, and a reminder time if you set one;</li>
        <li>your goals, if you set any: their names, their dates, and whether you got there;</li>
        <li>your check-ins (which habit, which day, and whether it was full, minimum or missed), your &ldquo;easy days&rdquo; (when you tapped Life happened) and your focus sessions;</li>
        <li>your app quotas: the app names and the minutes you give each one, any time you borrow, and which quotas you removed and when;</li>
        <li>if you turned on counting in the Android app, how many minutes each app with a quota was open each day;</li>
        <li>your sign-in sessions, with the IP address and device type each one came from, to keep your account safe.</li>
      </ul>
      <p>
        This is used only to run Keizoku for you: to show your habits and streaks, keep them the same on your
        devices, and keep your account safe.
      </p>
      <p>
        <strong>Messages you send us.</strong> If you use the contact form, Keizoku keeps your name, email and
        message so it can reply. They&apos;re deleted with your account, or when you ask.
      </p>

      <h2>App quotas and what they can see</h2>
      <p>
        These work only in the Android app, and only after you switch each one on in Android&apos;s settings. You can
        switch them off there at any time.
      </p>
      <ul>
        <li>
          <strong>Your list of apps.</strong> When you pick an app for a quota, Keizoku shows the apps on your phone.
          The list stays on your phone. Only the name and Android ID of an app you give a quota are saved.
        </li>
        <li>
          <strong>Counting (Usage access).</strong> Android lets Keizoku read how long apps were open. Keizoku uses it
          only for apps you gave a quota, and saves the minutes per day. In phone mode they stay on your phone. If
          you&apos;re signed in, they&apos;re saved to your account so your other devices can show them.
        </li>
        <li>
          <strong>The lock (Accessibility service).</strong> This tells Keizoku when an app with a quota opens, so it
          can show the lock screen once that app&apos;s time is used up. It can&apos;t read what&apos;s on your
          screen or what you type, and what it notices is not saved or sent anywhere.
        </li>
      </ul>

      <h2>Who else handles it</h2>
      <p>Keizoku uses these providers. They handle data only to provide their service to Keizoku:</p>
      <ul>
        <li><strong>Vercel</strong> hosts the website and servers, and keeps short-lived request logs.</li>
        <li><strong>Neon</strong> hosts the database where account data is stored.</li>
        <li>
          <strong>Resend</strong> sends the password-reset emails you ask for. It gets your email address and the
          email itself, nothing else.
        </li>
      </ul>
      <p>Nobody else gets your data, unless the law requires it.</p>

      <h2>On your phone</h2>
      <ul>
        <li>
          <strong>Reminders</strong> are scheduled on your phone, from your own habits. They are off until you turn
          them on, and you can turn them off in Android&apos;s settings at any time.
        </li>
        <li>
          <strong>If you sign in in the app</strong>, it keeps a sign-in token on your phone so you stay signed in.
          Signing out removes it.
        </li>
      </ul>

      <h2>Keeping it safe</h2>
      <p>
        Everything between your device and Keizoku&apos;s servers is encrypted (HTTPS). Every request is checked so
        you only ever see your own data. Passwords are never stored in plain text.
      </p>

      <h2>Deleting your data</h2>
      <p>
        You can delete your account on the <Link href="/delete-account">delete account page</Link>. This removes
        your account and everything in it (habits, goals, check-ins, easy days, focus sessions, quotas, counted minutes and sign-ins) from
        Keizoku&apos;s database straight away. Copies may stay in the database provider&apos;s backups for a short
        time before they expire. Data kept in phone mode is deleted by clearing the app&apos;s data or uninstalling
        it.
      </p>

      <h2>Children</h2>
      <p>Keizoku is not meant for children under 13, and doesn&apos;t knowingly collect their data.</p>

      <h2>Changes</h2>
      <p>If this policy changes, the new version will be posted here with a new date.</p>

      <h2>Contact</h2>
      <p>
        Questions about your data? Write on the <Link href="/contact">contact page</Link>
        {CONTACT_EMAIL ? (
          <>
            , or email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
          </>
        ) : null}
        .
      </p>
    </LegalPage>
  );
}
