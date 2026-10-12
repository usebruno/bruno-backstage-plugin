import {
  coreServices,
  createBackendPlugin,
} from '@backstage/backend-plugin-api';
import { createRouter } from './router';
import { catalogServiceRef } from '@backstage/plugin-catalog-node';
import { createUiCollectionStore } from './store/uiCollectionStore';
import {
  isRuntimeWritesAllowed,
  readRefreshSeconds,
} from './service/brunoConfig';
import { createManifestProbe } from './manifest/manifestProbe';
import { createRuntimeLinkStore } from './store/runtimeLinksStore';
import { brunoPermissions } from '@usebruno/backstage-plugin-bruno-common';

/**
 * brunoPlugin backend plugin
 *
 * @public
 */
export const brunoPlugin = createBackendPlugin({
  pluginId: 'bruno',
  register(env) {
    env.registerInit({
      deps: {
        httpAuth: coreServices.httpAuth,
        auth: coreServices.auth,
        permissions: coreServices.permissions,
        permissionsRegistry: coreServices.permissionsRegistry,
        httpRouter: coreServices.httpRouter,
        logger: coreServices.logger,
        config: coreServices.rootConfig,
        database: coreServices.database,
        catalog: catalogServiceRef,
        reader: coreServices.urlReader,
        cache: coreServices.cache,
      },
      async init({
        httpAuth,
        auth,
        permissions,
        permissionsRegistry,
        httpRouter,
        logger,
        config,
        database,
        catalog,
        reader,
        cache,
      }) {
        permissionsRegistry.addPermissions(brunoPermissions);

        const probe = createManifestProbe(config, reader, logger, cache);

        const uiCollectionStore = await createUiCollectionStore(
          database,
          isRuntimeWritesAllowed(config),
        );

        const runtimeLinksStore = await createRuntimeLinkStore(
          database,
          isRuntimeWritesAllowed(config),
        );

        httpRouter.addAuthPolicy({
          path: '/health',
          allow: 'unauthenticated',
        });

        httpRouter.addAuthPolicy({
          path: '/entities/:namespace/:name/docs',
          allow: 'user-cookie',
        });

        httpRouter.use(
          await createRouter(
            httpAuth,
            auth,
            permissions,
            logger,
            config,
            catalog,
            probe,
            uiCollectionStore,
            runtimeLinksStore,
            readRefreshSeconds(config),
          ),
        );
      },
    });
  },
});
