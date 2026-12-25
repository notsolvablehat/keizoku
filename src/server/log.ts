/**
 * Logs what failed without what the person typed: database errors carry the query's values (habit names,
 * messages), so only their code and constraint are kept.
 */
export function logError(where: string, err: unknown) {
  const e = err as { name?: string; message?: string; code?: string; constraint?: string; cause?: { code?: string; constraint?: string; message?: string } };
  const code = e?.code ?? e?.cause?.code;
  const fromQuery = !!e?.cause || /^Failed query/.test(e?.message ?? "");
  console.error(`${where} failed`, { name: e?.name, code, constraint: e?.constraint ?? e?.cause?.constraint, message: code || fromQuery ? undefined : e?.message });
}
