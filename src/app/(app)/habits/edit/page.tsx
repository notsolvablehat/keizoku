import { HabitFormScreen } from "@/components/screens/habit-form";

export const metadata = { title: "Edit habit" };

export default async function Page({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams;
  return <HabitFormScreen habitId={id ?? null} />;
}
