import { HabitFormScreen } from "@/components/screens/habit-form";

export const metadata = { title: "New habit" };

export default async function Page({ searchParams }: { searchParams: Promise<{ goal?: string }> }) {
  const { goal } = await searchParams;
  return <HabitFormScreen goalId={goal ?? null} />;
}
