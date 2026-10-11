import { InputError } from '@backstage/errors';
import { CreatePullRequestRequest } from '@usebruno/backstage-plugin-bruno-common';
import { readOptionalApiRefs, readOwnerRef } from '../utils/entityRefs';

const MAX_TITLE_LENGTH = 255;
const MAX_DESCRIPTION_LENGTH = 65_536;
const FILENAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*\.ya?ml$/;

function readString(raw: unknown, field: string): string {
  if (typeof raw !== 'string' || !raw.trim()) {
    throw new InputError(`\`${field}\` is required.`);
  }
  return raw.trim();
}

function readHttpUrl(raw: unknown, field: string): string {
  const url = readString(raw, field);
  let protocol: string;
  try {
    protocol = new URL(url).protocol;
  } catch {
    throw new InputError(`\`${field}\` is not a valid URL: ${url}`);
  }
  if (protocol !== 'https:' && protocol !== 'http:') {
    throw new InputError(`\`${field}\` must be an http(s) URL.`);
  }
  return url;
}

export function readPullRequestFields(
  body: unknown,
): Omit<CreatePullRequestRequest, 'name' | 'title'> {
  const raw = (body ?? {}) as Record<string, unknown>;
  const pullRequest = (raw.pullRequest ?? {}) as Record<string, unknown>;

  const filename = readString(raw.filename, 'filename');
  if (filename.length > MAX_TITLE_LENGTH || !FILENAME_PATTERN.test(filename)) {
    throw new InputError(
      '`filename` must be a file name (no path) ending in .yaml or .yml.',
    );
  }

  const title = readString(pullRequest.title, 'pullRequest.title');
  if (title.length > MAX_TITLE_LENGTH) {
    throw new InputError(
      `\`pullRequest.title\` is at most ${MAX_TITLE_LENGTH} characters.`,
    );
  }

  const description = pullRequest.description ?? '';
  if (
    typeof description !== 'string' ||
    description.length > MAX_DESCRIPTION_LENGTH
  ) {
    throw new InputError(
      `\`pullRequest.description\` must be text of at most ${MAX_DESCRIPTION_LENGTH} characters.`,
    );
  }

  return {
    collectionUrl: readHttpUrl(raw.collectionUrl, 'collectionUrl'),
    token: readString(raw.token, 'token'),
    owner: readOwnerRef(raw.owner),
    partOf: readOptionalApiRefs(raw.partOf),
    filename,
    pullRequest: { title, description },
  };
}
