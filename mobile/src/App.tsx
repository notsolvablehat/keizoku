import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Navigate, Outlet, Route, Routes, useLocation, useNavigate } from "react-router";
import { AppShell } from "@/components/app-shell";
import { Lottie } from "@/components/lottie";
import { FocusScreen } from "@/components/screens/focus";
import { HabitFormScreen } from "@/components/screens/habit-form";
import { GoalScreen } from "@/components/screens/goal";
import { GoalEndScreen } from "@/components/screens/goal-end";
import { HabitsScreen } from "@/components/screens/habits";
import { HistoryScreen } from "@/components/screens/history";
import { WeekScreen } from "@/components/screens/week";
import { QuotaNewScreen } from "@/components/screens/quota-new";
import { QuotasScreen } from "@/components/screens/quotas";
import { TodayScreen } from "@/components/screens/today";
import { STATE_KEY } from "@/data/client";
import { fetchState } from "@/data/source";
import { todayISO } from "@/lib/dates";
import { APP_HOME } from "@/lib/site";
import { LockGate } from "./lock";
import { PhoneSync } from "./notifications/sync";
import { PullToRefresh } from "./pull-to-refresh";
import { SignInScreen, SignUpScreen } from "./screens/auth";
import { ContactScreen } from "./screens/contact";
import { FirstHabitScreen } from "./screens/first-habit";
import { HelpScreen } from "./screens/help";
import { ImportScreen } from "./screens/import";
import { LeaveSheet } from "./screens/leave";
import { SettingsScreen } from "./screens/settings";
import { StorageScreen } from "./screens/storage";
import { UploadScreen } from "./screens/upload";
import { WelcomeScreen } from "./screens/welcome";
import { localDb } from "./db/local";
import { appState, hydrate, useApp, type AppStateStore } from "./state";
import { AppUpdates } from "./updates";

/** Really in the app: phone mode or signed in, with no copy or upload to finish first. */
const inApp = ({ mode, token, pending }: AppStateStore) =>
  !(pending && token) && (mode === "local" || (mode === "remote" && !!token));

/** Sends people where they belong: the intro first, then the copy/upload flows, then the app. */
function Start() {
  const { mode, token, pending } = useApp();
  if (pending === "import" && token) return <Navigate to="/import" replace />;
  if (pending === "upload" && token) return <Navigate to="/upload" replace />;
  if (mode === "local" || (mode === "remote" && token)) return <Navigate to={APP_HOME} replace />;
  return <Navigate to="/welcome" replace />;
}

/** The signed-in pages: the same screens as the website, plus the phone's own extras. */
function AppLayout() {
  const app = useApp();
  if (!inApp(app)) return <Start />;
  return (
    <AppShell>
      <PullToRefresh local={app.mode === "local"}>
        <Outlet />
      </PullToRefresh>
      <PhoneSync />
    </AppShell>
  );
}

function EditHabit() {
  const id = new URLSearchParams(useLocation().search).get("id");
  return <HabitFormScreen habitId={id} />;
}

const useParam = (name: string) => new URLSearchParams(useLocation().search).get(name);
const NewHabit = () => <HabitFormScreen goalId={useParam("goal")} />;
const Goal = () => <GoalScreen goalId={useParam("id")} from={useParam("from")} />;
const GoalEnd = () => <GoalEndScreen goalId={useParam("id")} />;

export function App() {
  const { ready } = useApp();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [splash, setSplash] = useState(true);
  useEffect(() => {
    // In phone mode, start waking the database right away, while the screens are still being drawn.
    void hydrate().then(() => {
      if (appState().mode === "local") void localDb().catch(() => undefined);
      if (!inApp(appState())) return;
      // Load Today behind the splash: the same query as useAppState, so the screen finds it ready or joins
      // it on its way. prefetchQuery swallows a failure; the screen then asks again and shows the error itself.
      const today = todayISO();
      void qc.prefetchQuery({
        queryKey: [...STATE_KEY, today],
        queryFn: ({ signal }) => fetchState(today, signal),
        staleTime: 15_000,
      });
    });
  }, [qc]);
  useEffect(() => {
    // Native back button, status bar and reminder taps; set up once the router exists.
    void import("./native").then((m) => m.setupNative(navigate));
  }, [navigate]);
  return (
    <>
      {ready && !splash ? <Screens /> : <Splash onDone={() => setSplash(false)} />}
      {/* Live updates and Play's update prompt, checked once a day. */}
      <AppUpdates />
    </>
  );
}

function Screens() {
  return (
    <LockGate>
      <Routes>
        <Route path="/" element={<Start />} />
        <Route path="/welcome" element={<WelcomeScreen />} />
        <Route path="/sign-in" element={<SignInScreen />} />
        <Route path="/sign-up" element={<SignUpScreen />} />
        <Route path="/import" element={<ImportScreen />} />
        <Route path="/upload" element={<UploadScreen />} />
        <Route path="/storage" element={<StorageScreen />} />
        <Route path="/settings" element={<SettingsScreen />} />
        <Route path="/help" element={<HelpScreen />} />
        <Route path="/contact" element={<ContactScreen />} />
        <Route path="/first-habit" element={<FirstHabitScreen />} />
        <Route element={<AppLayout />}>
          <Route path="/today" element={<TodayScreen />} />
          <Route path="/history" element={<HistoryScreen />} />
          <Route path="/week" element={<WeekScreen />} />
          <Route path="/habits" element={<HabitsScreen />} />
          <Route path="/habits/new" element={<NewHabit />} />
          <Route path="/habits/edit" element={<EditHabit />} />
          <Route path="/quotas" element={<QuotasScreen />} />
          <Route path="/quotas/new" element={<QuotaNewScreen />} />
          <Route path="/goals" element={<Goal />} />
          <Route path="/goals/end" element={<GoalEnd />} />
          <Route path="/focus" element={<FocusScreen />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {/* Asked by "Sign out" in the account menu, Settings and Storage & backup. */}
      <LeaveSheet />
    </LockGate>
  );
}

/** The sprout grows out of the soil, then the app opens (skipped with Reduce Motion). */
function Splash({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, 1800); // in case the animation can't load
    return () => clearTimeout(t);
  }, [onDone]);
  return (
    <main className="flex min-h-dvh flex-col items-center justify-between px-6 pt-24 pb-14">
      <div />
      <div className="flex flex-col items-center gap-4">
        <Lottie name="sprout-grow" className="size-40" label="Keizoku" onComplete={() => setTimeout(onDone, 350)} />
        <h1 className="text-[34px] font-bold tracking-tight">Keizoku</h1>
      </div>
      <div className="flex flex-col items-center gap-1 text-center">
        <span className="text-[15px]">継続は力なり</span>
        <span className="text-[13px] text-stone">Persistence is power</span>
      </div>
    </main>
  );
}
