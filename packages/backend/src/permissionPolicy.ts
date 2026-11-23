import { createBackendModule } from '@backstage/backend-plugin-api';
import {
  AuthorizeResult,
  PolicyDecision,
} from '@backstage/plugin-permission-common';
import {
  PermissionPolicy,
  PolicyQuery,
  PolicyQueryUser,
} from '@backstage/plugin-permission-node';
import { policyExtensionPoint } from '@backstage/plugin-permission-node/alpha';
import {
  brunoCollectionUpdatePermission,
  brunoLinkCreatePermission,
  brunoLinkDeletePermission,
  brunoPermissions,
} from '@usebruno/backstage-plugin-bruno-common';

const ALL_BRUNO_PERMISSIONS = brunoPermissions.map(p => p.name);

const BRUNO_PERMISSIONS_BY_OWNER: Record<string, string[]> = {
  'user:default/guest': ALL_BRUNO_PERMISSIONS,
  'group:default/bruno-admins': ALL_BRUNO_PERMISSIONS,
  'group:default/bruno-editors': [
    brunoCollectionUpdatePermission.name,
    brunoLinkCreatePermission.name,
    brunoLinkDeletePermission.name,
  ],
  'group:default/bruno-viewers': [],
};

export class DemoPermissionPolicy implements PermissionPolicy {
  async handle(
    request: PolicyQuery,
    user?: PolicyQueryUser,
  ): Promise<PolicyDecision> {
    if (!ALL_BRUNO_PERMISSIONS.includes(request.permission.name)) {
      return { result: AuthorizeResult.ALLOW };
    }
    const allowed = (user?.info.ownershipEntityRefs ?? []).some(ref =>
      BRUNO_PERMISSIONS_BY_OWNER[ref]?.includes(request.permission.name),
    );
    return { result: allowed ? AuthorizeResult.ALLOW : AuthorizeResult.DENY };
  }
}

export default createBackendModule({
  pluginId: 'permission',
  moduleId: 'demo-policy',
  register(reg) {
    reg.registerInit({
      deps: { policy: policyExtensionPoint },
      async init({ policy }) {
        policy.setPolicy(new DemoPermissionPolicy());
      },
    });
  },
});
