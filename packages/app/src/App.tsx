import { createApp } from '@backstage/frontend-defaults';
import catalogPlugin from '@backstage/plugin-catalog/alpha';
import { navModule } from './modules/nav';
import { homeModule } from './modules/home';
import { signInModule } from './modules/signIn';
import {
  brunoAppModule,
  brunoCatalogModule,
} from '@usebruno/backstage-plugin-bruno/alpha';

export default createApp({
  features: [
    catalogPlugin,
    navModule,
    homeModule,
    signInModule,
    brunoAppModule,
    brunoCatalogModule,
  ],
});
