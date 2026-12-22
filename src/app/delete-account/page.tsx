import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal/legal-page";
import { DeleteAccountForm } from "./delete-account-form";

export const metadata: Metadata = {
  title: "Delete your account",
  description: "Delete your Keizoku account and all of its data.",
  alternates: { canonical: "/delete-account" },
};

/** Account deletion. Google Play needs a web page for this as well as the option inside the app. */
export default function DeleteAccountPage() {
  return (
    <LegalPage title="Delete your account">
      <p>
        Deleting your Keizoku account removes it and <strong>everything in it</strong> from Keizoku&apos;s servers
        straight away: your habits, check-ins, easy days, focus sessions, app quotas, messages you sent us, and your
        sign-ins. This can&apos;t be undone. Copies may stay in the database provider&apos;s backups for a short time
        before they expire.
      </p>

      <h2>Delete it here</h2>
      <DeleteAccountForm />

      <h2>Signed in on the Android app?</h2>
      <p>
        It&apos;s the same account. Open this page in your phone&apos;s browser, sign in with the same email and
        password, and delete it here. After that, the app signs you out.
      </p>

      <h2>Data kept only on your phone</h2>
      <p>
        If you use the app in phone mode without an account, there&apos;s nothing on Keizoku&apos;s servers. To
        delete it, clear Keizoku&apos;s data in Android Settings › Apps › Keizoku › Storage, or uninstall the app.
      </p>

      <p>
        Questions? <Link href="/contact">Write to us</Link>.
      </p>
    </LegalPage>
  );
}
