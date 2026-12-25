import { GoalEndScreen } from "@/components/screens/goal-end";

export const metadata = { title: "Did you get there?" };

export default async function Page({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams;
  return <GoalEndScreen goalId={id ?? null} />;
}
