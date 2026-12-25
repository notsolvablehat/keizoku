import type { Metadata } from "next";
import { Landing } from "@/components/landing";
import { DESCRIPTION, PLAY_URL, SITE_NAME, SITE_URL, TAGLINE } from "@/lib/site";

/** Public landing page. Signed-in visitors never see it: the proxy sends them to the app. */
export const metadata: Metadata = {
  title: { absolute: `${SITE_NAME}: ${TAGLINE} | Habit tracker` },
  description: DESCRIPTION,
  alternates: { canonical: "/" },
};

const FEATURES = [
  "A full version and a tiny minimum for every habit",
  "Never miss twice: a nudge the day after a miss",
  "Easy days for when life happens",
  "Focus sessions",
  "Streaks and a history heatmap",
  "Monthly app quotas",
  "Goals with an end date",
  "No account needed on Android: habits can stay on the phone",
];

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebApplication",
      "@id": `${SITE_URL}/#app`,
      name: SITE_NAME,
      url: SITE_URL,
      description: DESCRIPTION,
      applicationCategory: "LifestyleApplication",
      operatingSystem: "Any (web browser)",
      browserRequirements: "Requires a modern web browser",
      inLanguage: "en",
      offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
      sameAs: [PLAY_URL],
      featureList: FEATURES,
    },
    {
      "@type": "MobileApplication",
      "@id": `${SITE_URL}/#android`,
      name: SITE_NAME,
      description: `${SITE_NAME} for Android. Use it with no account in phone mode, where your data stays on your phone, or sign in to keep the same habits on the website.`,
      applicationCategory: "LifestyleApplication",
      operatingSystem: "Android",
      installUrl: PLAY_URL,
      inLanguage: "en",
      offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: SITE_NAME,
      url: SITE_URL,
      inLanguage: "en",
    },
  ],
};

export default function Home() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <Landing />
    </>
  );
}
