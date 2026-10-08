import { createBackendPlugin } from '@backstage/backend-plugin-api';
import { mockServices, startTestBackend } from '@backstage/backend-test-utils';
import { catalogProcessingExtensionPoint } from '@backstage/plugin-catalog-node';
import { catalogModuleBruno } from './module';
import { BrunoCollectionEntityProvider } from './provider/BrunoEntityProvider';
import { BrunoKindProcessor } from './processor/BrunoKindProcessor';

describe('catalogModuleBruno', () => {
  it('registers the Bruno entity provider and kind processor with the catalog', async () => {
    const extensionPoint = {
      addProcessor: jest.fn(),
      addEntityProvider: jest.fn(),
      addPlaceholderResolver: jest.fn(),
      setOnProcessingErrorHandler: jest.fn(),
    };
    const scheduler = mockServices.scheduler.mock();
    const catalog = createBackendPlugin({
      pluginId: 'catalog',
      register(env) {
        env.registerExtensionPoint(
          catalogProcessingExtensionPoint,
          extensionPoint,
        );
        env.registerInit({ deps: {}, async init() {} });
      },
    });

    await startTestBackend({
      features: [
        catalog,
        catalogModuleBruno,
        scheduler.factory,
        mockServices.rootConfig.factory({
          data: { bruno: { schedule: { frequencySeconds: 15 } } },
        }),
      ],
    });

    expect(extensionPoint.addEntityProvider).toHaveBeenCalledTimes(1);
    expect(extensionPoint.addEntityProvider.mock.calls[0][0]).toBeInstanceOf(
      BrunoCollectionEntityProvider,
    );
    expect(extensionPoint.addProcessor).toHaveBeenCalledTimes(1);
    expect(extensionPoint.addProcessor.mock.calls[0][0]).toBeInstanceOf(
      BrunoKindProcessor,
    );
    expect(scheduler.createScheduledTaskRunner).toHaveBeenCalledWith({
      frequency: { seconds: 15 },
      timeout: { seconds: 30 },
      initialDelay: { seconds: 3 },
    });
  });
});
