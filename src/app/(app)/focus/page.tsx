import { Suspense } from "react";
import { FocusScreen } from "@/components/screens/focus";

export const metadata = { title: "Focus" };

export default function Page() {
  return (
    <Suspense>
      <FocusScreen />
    </Suspense>
  );
}
