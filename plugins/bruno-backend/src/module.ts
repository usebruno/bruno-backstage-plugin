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
import { ScmIntegrations } from '@backstage/integration';

export const brunoCatalogModule = createBackendModule({
  pluginId: 'bruno',
  moduleId: 'bruno-entity-provider',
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

        const probe = createManifestProbe(config, reader, logger);

        const storedCollections = createStoreCollectionReader(discovery, auth);

        catalog.addEntityProvider(
          new BrunoCollectionEntityProvider(
            config,
            logger,
            probe,
            scheduler.createScheduledTaskRunner(schedule),
            storedCollections,
          ),
        );

        const integrations = ScmIntegrations.fromConfig(config);

        catalog.addProcessor(
          new BrunoKindProcessor(logger, probe, integrations),
        );
      },
    });
  },
});
