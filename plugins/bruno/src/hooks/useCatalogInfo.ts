import { useMemo } from 'react';
import { stringifyEntityRef } from '@backstage/catalog-model';
import { configApiRef, useApi } from '@backstage/frontend-plugin-api';
import {
  buildBrunoEntity,
  toCatalogInfoYaml,
} from '@usebruno/backstage-plugin-bruno-common';
import { CollectionDetails } from './useCollectionDetails';

export default function useCatalogInfo(
  { name, title, owner, partOf }: CollectionDetails,
  url?: string,
) {
  const ownerRef = owner ? stringifyEntityRef(owner) : undefined;
  const partOfRefs = useMemo(
    () => partOf.map(entity => stringifyEntityRef(entity)),
    [partOf],
  );
  const yaml = useMemo(
    () =>
      toCatalogInfoYaml(
        buildBrunoEntity({
          name,
          title,
          owner: ownerRef,
          partOf: partOfRefs,
          url,
        }),
      ),
    [name, title, ownerRef, partOfRefs, url],
  );
  return { ownerRef, partOfRefs, yaml };
}

export function useCatalogFilename(): string {
  return (
    useApi(configApiRef).getOptionalString('catalog.import.entityFilename') ??
    'catalog-info.yaml'
  );
}
