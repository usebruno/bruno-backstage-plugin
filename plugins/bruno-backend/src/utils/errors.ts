export function errorMessage(err: unknown): string {
  return String((err as Error)?.message ?? err);
}
