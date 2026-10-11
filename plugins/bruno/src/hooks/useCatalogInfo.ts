import { useMemo } from 'react';
import { stringifyEntityRef } from '@backstage/catalog-model';
import {
  buildBrunoEntity,
  toCatalogInfoYaml,
} from '@usebruno/backstage-plugin-bruno-common';
import { CollectionDetails } from './useCollectionDetails';

export default function useCatalogInfo({
  name,
  title,
  owner,
  partOf,
}: CollectionDetails) {
  const ownerRef = owner ? stringifyEntityRef(owner) : undefined;
  const partOfRefs = useMemo(
    () => partOf.map(entity => stringifyEntityRef(entity)),
    [partOf],
  );
  const yaml = useMemo(
    () =>
      toCatalogInfoYaml(
        buildBrunoEntity({ name, title, owner: ownerRef, partOf: partOfRefs }),
      ),
    [name, title, ownerRef, partOfRefs],
  );
  return { ownerRef, partOfRefs, yaml };
}
