import { expect, it } from "vitest";
import { readJson } from "./body";

const post = (text: string) =>
  new Request("http://x", { method: "POST", body: new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode(text)); c.close(); } }), duplex: "half" } as RequestInit);

it("reads JSON within the limit and refuses more, even without a Content-Length", async () => {
  expect(await readJson(post('{"a":1}'), 100)).toEqual({ ok: true, body: { a: 1 } });
  expect(await readJson(post(JSON.stringify("x".repeat(200))), 100)).toEqual({ ok: false });
  expect(await readJson(post("not json"), 100)).toEqual({ ok: true, body: null });
});
