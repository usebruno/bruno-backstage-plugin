import { ResponseError } from '@backstage/errors';

export function errorMessage(error: unknown): string {
  if (error instanceof ResponseError) {
    return error.body.error.message;
  }
  return error instanceof Error ? error.message : String(error);
}
