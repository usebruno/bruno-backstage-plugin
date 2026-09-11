import {
  createFrontendPlugin,
} from '@backstage/frontend-plugin-api';

import { rootRouteRef } from './routes';

export const brunoPlugin = createFrontendPlugin({
  pluginId: 'bruno',
  extensions: [],
  routes: {
    root: rootRouteRef,
  }
});
