import { GoalScreen } from "@/components/screens/goal";

export const metadata = { title: "Goal" };

export default async function Page({ searchParams }: { searchParams: Promise<{ id?: string; from?: string }> }) {
  const { id, from } = await searchParams;
  return <GoalScreen goalId={id ?? null} from={from ?? null} />;
}
