import {
  coreServices,
  createBackendModule,
} from '@backstage/backend-plugin-api';
import { catalogProcessingExtensionPoint } from '@backstage/plugin-catalog-node';
import { readSchedule } from './service/schedule';
import { createManifestProbe } from './manifest/manifestProbe';
import { createStoreCollectionReader } from './provider/storedCollection';
import { BrunoCollectionEntityProvider } from './provider/BrunoEntityProvider';
import { BrunoKindProcessor } from './processor/BrunoKindProcessor';
import { createRuntimeLinkReader } from './processor/runtimeLinks';
import { ScmIntegrations } from '@backstage/integration';

export const catalogModuleBruno = createBackendModule({
  pluginId: 'catalog',
  moduleId: 'bruno',
  register(env) {
    env.registerInit({
      deps: {
        catalog: catalogProcessingExtensionPoint,
        logger: coreServices.logger,
        config: coreServices.rootConfig,
        reader: coreServices.urlReader,
        scheduler: coreServices.scheduler,
        discovery: coreServices.discovery,
        auth: coreServices.auth,
      },
      async init({
        catalog,
        logger,
        config,
        reader,
        scheduler,
        discovery,
        auth,
      }) {
        const schedule = readSchedule(config);
        const integrations = ScmIntegrations.fromConfig(config);
        const probe = createManifestProbe(config, reader, logger);
        const storedCollections = createStoreCollectionReader({
          discovery,
          auth,
        });

        catalog.addEntityProvider(
          new BrunoCollectionEntityProvider({
            config,
            logger,
            probe,
            taskRunnner: scheduler.createScheduledTaskRunner(schedule),
            storedCollections,
          }),
        );

        catalog.addProcessor(
          new BrunoKindProcessor({
            logger,
            probe,
            integrations,
            runtimeLinks: createRuntimeLinkReader({ discovery, auth }),
          }),
        );
      },
    });
  },
});
