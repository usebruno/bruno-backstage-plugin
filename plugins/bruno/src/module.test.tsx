import { isValidElement } from 'react';
import { ApiBlueprint } from '@backstage/frontend-plugin-api';
import { createExtensionTester } from '@backstage/frontend-test-utils';
import { IconBundleBlueprint } from '@backstage/plugin-app-react';
import { entityPresentationApiRef } from '@backstage/plugin-catalog-react';
import { catalogApiMock } from '@backstage/plugin-catalog-react/testUtils';
import { BrunoKindIcon } from './components/BrunoLogo';
import {
  brunoAppModule,
  brunoCatalogModule,
  brunoEntityPresentationApi,
  brunoIconBundle,
} from './module';
import { makeEntity } from './components/testUtils';

describe('bruno modules', () => {
  it('the app module provides the kind:bruno icon bundle', () => {
    expect(brunoAppModule.pluginId).toBe('app');
    const icons = createExtensionTester(brunoIconBundle).get(
      IconBundleBlueprint.dataRefs.icons,
    );
    const icon = icons['kind:bruno'];
    expect(isValidElement(icon) && icon.type).toBe(BrunoKindIcon);
  });

  it('the catalog module presents Bruno entities with the Bruno icon', () => {
    expect(brunoCatalogModule.pluginId).toBe('catalog');
    const factory = createExtensionTester(brunoEntityPresentationApi).get(
      ApiBlueprint.dataRefs.factory,
    );
    expect(factory.api).toBe(entityPresentationApiRef);
    const presentation = factory.factory({
      catalogApi: catalogApiMock(),
    }) as typeof entityPresentationApiRef.T;
    expect(
      presentation.forEntity(makeEntity('Bruno', { name: 'orders' })).snapshot
        .Icon,
    ).toBe(BrunoKindIcon);
  });
});
