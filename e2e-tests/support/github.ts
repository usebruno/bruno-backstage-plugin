export const FIXTURE_REPO =
  'https://github.com/usebruno/bruno-backstage-plugin';

export const FIXTURE_REF = process.env.E2E_FIXTURE_REF || 'e2e-unit-tests';

export function fixtureUrl(path: string, ref: string = FIXTURE_REF) {
  return `${FIXTURE_REPO}/tree/${ref}/${path}`;
}

export function collectionUrl(folder: string, ref: string = FIXTURE_REF) {
  return fixtureUrl(`e2e-tests/collections/${folder}`, ref);
}

export const URL_LOCATION_TARGET = `${FIXTURE_REPO}/blob/${FIXTURE_REF}/e2e-tests/catalog/github/catalog-info.yaml`;

export function brunoDeepLink(repoUrl: string) {
  return `https://fetch.usebruno.com/?url=${encodeURIComponent(repoUrl)}`;
}
