import { afterEach, expect, it, vi } from "vitest";
import { readTwice, SLOW, timedFetch } from "./timed-fetch";

const hang = (_: unknown, init?: RequestInit) =>
  new Promise<Response>((_ok, no) => init!.signal!.addEventListener("abort", () => no(init!.signal!.reason)));

afterEach(() => vi.unstubAllGlobals());

it("gives up on a request that never answers", async () => {
  vi.stubGlobal("fetch", hang);
  await expect(timedFetch("/x", {}, 10)).rejects.toThrow(SLOW);
});

it("still honours the caller's own cancel", async () => {
  vi.stubGlobal("fetch", hang);
  const c = new AbortController();
  const p = timedFetch("/x", { signal: c.signal }, 5_000);
  c.abort();
  await expect(p).rejects.toMatchObject({ name: "AbortError" });
});

it("asks again when a read gets stuck, but not when it was refused", async () => {
  let n = 0;
  await expect(readTwice(async () => { if (n++ === 0) throw new Error(SLOW); return "ok"; })).resolves.toBe("ok");
  const refused = vi.fn().mockRejectedValue(new Error("Request failed (500)"));
  await expect(readTwice(refused)).rejects.toThrow("500");
  expect(refused).toHaveBeenCalledTimes(1);
});
