import { Entity, stringifyEntityRef } from '@backstage/catalog-model';
import { usePermission } from '@backstage/plugin-permission-react';
import {
  brunoCollectionDeletePermission,
  brunoCollectionUpdatePermission,
} from '@usebruno/backstage-plugin-bruno-common';
import useRuntimeWritesEnabled from './useRuntimeWritesEnabled';

export default function useUiCollectionPermissions(entity?: Entity): {
  canEdit: boolean;
  canDelete: boolean;
} {
  const resourceRef = entity ? stringifyEntityRef(entity) : undefined;
  const { allowed: updateAllowed } = usePermission({
    permission: brunoCollectionUpdatePermission,
    resourceRef,
  });
  const { allowed: deleteAllowed } = usePermission({
    permission: brunoCollectionDeletePermission,
    resourceRef,
  });
  const writesEnabled = useRuntimeWritesEnabled();

  return {
    canEdit: !!entity && writesEnabled && updateAllowed,
    canDelete: !!entity && writesEnabled && deleteAllowed,
  };
}
