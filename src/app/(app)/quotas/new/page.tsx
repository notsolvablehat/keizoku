import { Suspense } from "react";
import { QuotaNewScreen } from "@/components/screens/quota-new";

export const metadata = { title: "App quota" };

export default function Page() {
  return (
    <Suspense>
      <QuotaNewScreen />
    </Suspense>
  );
}
