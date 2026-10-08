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
        httpRouter: coreServices.httpRouter,
        logger: coreServices.logger,
        config: coreServices.rootConfig,
        database: coreServices.database,
        catalog: catalogServiceRef,
        reader: coreServices.urlReader,
      },
      async init({
        httpAuth,
        httpRouter,
        logger,
        config,
        database,
        catalog,
        reader,
      }) {
        const probe = createManifestProbe(config, reader, logger);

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
