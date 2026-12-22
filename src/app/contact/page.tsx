import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal/legal-page";
import { WebContactForm } from "./web-contact-form";

export const metadata: Metadata = {
  title: "Contact",
  description: "Questions, ideas or something broken in Keizoku? Write to the person who builds it.",
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  return (
    <LegalPage title="Contact">
      <p>
        Questions, ideas, or something not working? Keizoku is built by one person, who reads every message and
        replies by email.
      </p>
      <p>
        Asking about your data? The <Link href="/privacy">privacy policy</Link> says what Keizoku keeps, and you can{" "}
        <Link href="/delete-account">delete your account</Link> yourself at any time.
      </p>
      <div className="mt-8">
        <WebContactForm />
      </div>
    </LegalPage>
  );
}
