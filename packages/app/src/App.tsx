import { createApp } from '@backstage/frontend-defaults';
import catalogPlugin from '@backstage/plugin-catalog/alpha';
import { navModule } from './modules/nav';
import { homeModule } from './modules/home';
import {
  brunoAppModule,
  brunoCatalogModule,
} from '@usebruno/backstage-plugin-bruno';

export default createApp({
  features: [
    catalogPlugin,
    navModule,
    homeModule,
    brunoAppModule,
    brunoCatalogModule,
  ],
});
