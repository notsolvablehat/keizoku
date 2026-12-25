"use client";
import { Download, Mail, Trash2 } from "@/components/pixel/icons";
import { useRouter } from "next/navigation";
import type { UserMenuItem } from "@/components/arc/user-menu/user-menu";
import { signOut } from "@/lib/auth-client";

/**
 * The few places the website and the Android app differ inside shared screens. The app swaps this module
 * (mobile/vite.config.mts): its account menu opens Settings and Storage & backup, and "Sign out" asks first.
 */
export function useAccountMenu(): { items: UserMenuItem[]; onSignOut: () => Promise<void> } {
  const router = useRouter();
  return {
    items: [
      { label: "Download my data", icon: <Download size={16} />, // A file download from an API route, not a page: a plain navigation is what saves it.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      onSelect: () => window.location.assign("/api/export") },
      { label: "Contact us", icon: <Mail size={16} />, onSelect: () => router.push("/contact") },
      { label: "Delete account", icon: <Trash2 size={16} />, onSelect: () => router.push("/delete-account") },
    ],
    onSignOut: async () => {
      await signOut();
      router.replace("/sign-in");
    },
  };
}
