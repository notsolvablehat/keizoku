import { Database, Settings } from "@/components/pixel/icons";
import { useNavigate } from "react-router";
import type { UserMenuItem } from "@/components/arc/user-menu/user-menu";
import { askToLeave } from "../screens/leave";

/** The app's version of `@/data/app-extras`: Settings and Storage & backup, and a sign-out that asks first. */
export function useAccountMenu(): { items: UserMenuItem[]; onSignOut: () => Promise<void> } {
  const navigate = useNavigate();
  return {
    items: [
      { label: "Settings", icon: <Settings size={16} />, onSelect: () => void navigate("/settings") },
      { label: "Storage & backup", icon: <Database size={16} />, onSelect: () => void navigate("/storage") },
    ],
    onSignOut: async () => askToLeave(),
  };
}
