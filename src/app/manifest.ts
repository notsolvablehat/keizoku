import type { MetadataRoute } from "next";
import { APP_HOME, SITE_NAME, TAGLINE } from "@/lib/site";

/** "Add to Home Screen" opens Keizoku full-screen, like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE_NAME,
    short_name: SITE_NAME,
    description: TAGLINE,
    start_url: APP_HOME,
    display: "standalone",
    background_color: "#141414",
    theme_color: "#141414",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
