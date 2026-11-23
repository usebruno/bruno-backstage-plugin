import { configApiRef, useApi } from '@backstage/frontend-plugin-api';

const DEFAULT_CATALOG_FILENAME = 'catalog-info.yaml';

export default function useCatalogFilename(): string {
  return (
    useApi(configApiRef).getOptionalString('catalog.import.entityFilename') ??
    DEFAULT_CATALOG_FILENAME
  );
}
