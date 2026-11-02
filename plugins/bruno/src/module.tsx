import {
  ApiBlueprint,
  createFrontendModule,
} from '@backstage/frontend-plugin-api';
import { IconBundleBlueprint } from '@backstage/plugin-app-react';
import { DefaultEntityPresentationApi } from '@backstage/plugin-catalog';
import {
  catalogApiRef,
  entityPresentationApiRef,
} from '@backstage/plugin-catalog-react';
import { BrunoIconColor, BrunoKindIcon } from './components/BrunoLogo';

const brunoIconBundle = IconBundleBlueprint.make({
  name: 'bruno',
  params: {
    icons: {
      'kind:bruno': <BrunoKindIcon />,
      bruno: <BrunoIconColor />,
    },
  },
});

const brunoEntityPresentationApi = ApiBlueprint.make({
  name: 'entity-presentation',
  params: defineParams =>
    defineParams({
      api: entityPresentationApiRef,
      deps: { catalogApi: catalogApiRef },
      factory: ({ catalogApi }) =>
        DefaultEntityPresentationApi.create({
          catalogApi,
          kindIcons: { bruno: BrunoKindIcon },
        }),
    }),
});

export const brunoAppModule = createFrontendModule({
  pluginId: 'app',
  extensions: [brunoIconBundle],
});

export const brunoCatalogModule = createFrontendModule({
  pluginId: 'catalog',
  extensions: [brunoEntityPresentationApi],
});
