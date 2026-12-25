/** Reads a JSON body, giving up as soon as it passes `max` bytes (Content-Length can be left out or wrong). */
export async function readJson(req: Request, max: number): Promise<{ ok: true; body: unknown } | { ok: false }> {
  if (Number(req.headers.get("content-length") ?? 0) > max) return { ok: false };
  const reader = req.body?.getReader();
  if (!reader) return { ok: true, body: null };
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel().catch(() => undefined);
      return { ok: false };
    }
    parts.push(value);
  }
  try {
    return { ok: true, body: JSON.parse(Buffer.concat(parts).toString("utf8")) };
  } catch {
    return { ok: true, body: null };
  }
}
