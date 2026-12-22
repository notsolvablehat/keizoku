import { Suspense } from "react";
import { QuotasScreen } from "@/components/screens/quotas";

export const metadata = { title: "Quotas" };

export default function Page() {
  return (
    <Suspense>
      <QuotasScreen />
    </Suspense>
  );
}
