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
  brunoPermissions,
} from '@usebruno/backstage-plugin-backend';

const ALL_BRUNO_PERMISSIONS = brunoPermissions.map(p => p.name);

const BRUNO_PERMISSIONS_BY_OWNER: Record<string, string[]> = {
  'user:default/guest': ALL_BRUNO_PERMISSIONS,
  'group:default/bruno-admins': ALL_BRUNO_PERMISSIONS,
  'group:default/bruno-editors': [brunoCollectionUpdatePermission.name],
  'group:default/bruno-viewers': [],
  'group:default/guests': ALL_BRUNO_PERMISSIONS,
  'user:default/devsi': ALL_BRUNO_PERMISSIONS,
  'user:default/lokesh': [brunoCollectionUpdatePermission.name],
  'user:default/abhishek.devgan': [brunoCollectionUpdatePermission.name],
  'user:default/aparna': [],
};

export class DemoPermissionPolicy implements PermissionPolicy {
  async handle(
    request: PolicyQuery,
    user?: PolicyQueryUser,
  ): Promise<PolicyDecision> {
    if (!ALL_BRUNO_PERMISSIONS.includes(request.permission.name)) {
      return { result: AuthorizeResult.ALLOW };
    }
    const mapped = (user?.info.ownershipEntityRefs ?? []).filter(
      ref => ref in BRUNO_PERMISSIONS_BY_OWNER,
    );
    const allowed =
      mapped.length > 0
        ? mapped.some(ref =>
            BRUNO_PERMISSIONS_BY_OWNER[ref].includes(request.permission.name),
          )
        : !!user;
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
