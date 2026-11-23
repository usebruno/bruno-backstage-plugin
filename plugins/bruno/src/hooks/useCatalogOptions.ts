import { useEffect, useState } from 'react';
import { useApi } from '@backstage/frontend-plugin-api';
import { Entity } from '@backstage/catalog-model';
import { catalogApiRef } from '@backstage/plugin-catalog-react';
import { errorMessage } from '../lib/errorMessage';

export interface CatalogOptions {
  entities: Entity[];
  loading: boolean;
  error?: string;
}

export const OPTION_FIELDS = [
  'kind',
  'metadata.name',
  'metadata.namespace',
  'metadata.title',
  'spec.profile.displayName',
];
export const SEARCH_FIELDS = [
  'metadata.name',
  'metadata.title',
  'spec.profile.displayName',
];
export const OPTION_LIMIT = 50;
export const SEARCH_DEBOUNCE_MS = 300;

export default function useCatalogOptions(
  kinds: string[],
  term: string,
): CatalogOptions {
  const catalogApi = useApi(catalogApiRef);
  const [options, setOptions] = useState<CatalogOptions>({
    entities: [],
    loading: true,
  });

  const kindKey = kinds.join(',');

  useEffect(() => {
    let cancelled = false;
    const search = term.trim();
    setOptions(current => ({ ...current, loading: true, error: undefined }));

    const timer = setTimeout(
      () => {
        catalogApi
          .queryEntities({
            filter: { kind: kindKey.split(',') },
            ...(search && {
              fullTextFilter: { term: search, fields: SEARCH_FIELDS },
            }),
            fields: OPTION_FIELDS,
            orderFields: { field: 'metadata.name', order: 'asc' },
            limit: OPTION_LIMIT,
            totalItems: 'exclude',
          })
          .then(response => {
            if (!cancelled) {
              setOptions({ entities: response.items, loading: false });
            }
          })
          .catch((error: unknown) => {
            if (!cancelled) {
              setOptions(current => ({
                ...current,
                loading: false,
                error: errorMessage(error),
              }));
            }
          });
      },
      search ? SEARCH_DEBOUNCE_MS : 0,
    );

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [catalogApi, kindKey, term]);

  return options;
}
