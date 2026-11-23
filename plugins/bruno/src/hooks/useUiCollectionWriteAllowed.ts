import { Entity, stringifyEntityRef } from '@backstage/catalog-model';
import { usePermission } from '@backstage/plugin-permission-react';
import {
  brunoCollectionDeletePermission,
  brunoCollectionUpdatePermission,
} from '@usebruno/backstage-plugin-bruno-common';
import useRuntimeWritesEnabled from './useRuntimeWritesEnabled';

export default function useUiCollectionWriteAllowed(
  entity: Entity | undefined,
  permission:
    | typeof brunoCollectionUpdatePermission
    | typeof brunoCollectionDeletePermission,
): boolean {
  const runtimeWritesEnabled = useRuntimeWritesEnabled();
  const { allowed } = usePermission({
    permission,
    resourceRef: entity ? stringifyEntityRef(entity) : undefined,
  });
  return runtimeWritesEnabled && allowed;
}
