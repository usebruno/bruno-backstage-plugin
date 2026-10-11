import {
  AuthenticationError,
  ConflictError,
  InputError,
  NotAllowedError,
  NotFoundError,
  ServiceUnavailableError,
} from '@backstage/errors';
import { FetchFn } from './types';

const REQUEST_TIMEOUT_MS = 60_000;

export function encodePath(path: string): string {
  return path.split('/').map(encodeURIComponent).join('/');
}

function hostMessage(body: unknown): string | undefined {
  if (!body || typeof body !== 'object') {
    return undefined;
  }
  const record = body as Record<string, unknown>;
  const nested = record.error;
  if (nested && typeof nested === 'object') {
    const message = (nested as Record<string, unknown>).message;
    if (typeof message === 'string') {
      return message;
    }
  }
  for (const value of [record.message, nested]) {
    if (typeof value === 'string' && value) {
      return value;
    }
  }
  return undefined;
}

export async function scmRequest<T>(options: {
  fetch: FetchFn;
  label: string;
  action: string;
  url: string;
  method?: string;
  headers: Record<string, string>;
  body?: string | FormData;
  allowNotFound?: boolean;
}): Promise<T | undefined> {
  const { label, action } = options;
  let response: Response;
  try {
    response = await options.fetch(options.url, {
      method: options.method ?? 'GET',
      headers: options.headers,
      body: options.body,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    throw new ServiceUnavailableError(
      `${label} could not be reached to ${action}: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }

  if (response.ok) {
    const text = response.status === 204 ? '' : await response.text();
    return (text ? JSON.parse(text) : undefined) as T | undefined;
  }
  if (response.status === 404 && options.allowNotFound) {
    return undefined;
  }

  let detail: string | undefined;
  try {
    detail = hostMessage(JSON.parse(await response.text()));
  } catch {
    detail = undefined;
  }
  const message = `${label} refused to ${action} (${response.status}${
    detail ? `: ${detail}` : ''
  }).`;

  switch (response.status) {
    case 400:
      throw new InputError(message);
    case 401:
      throw new AuthenticationError(
        `${message} Your ${label} session has expired; sign in again.`,
      );
    case 403:
      throw new NotAllowedError(
        `${message} Check that your ${label} account can write to this repository.`,
      );
    case 404:
      throw new NotFoundError(message);
    case 409:
    case 422:
      throw new ConflictError(message);
    case 429:
      throw new ServiceUnavailableError(
        `${message} ${label} is rate limiting requests; try again later.`,
      );
    default:
      throw new Error(message);
  }
}
