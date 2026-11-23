import {
  ApiBlueprint,
  discoveryApiRef,
  fetchApiRef,
} from '@backstage/frontend-plugin-api';
import { brunoApiRef } from './BrunoApi';
import { BrunoClient } from './BrunoClient';

export const brunoApi = ApiBlueprint.make({
  name: 'bruno',
  params: defineParams =>
    defineParams({
      api: brunoApiRef,
      deps: {
        discoveryApi: discoveryApiRef,
        fetchApi: fetchApiRef,
      },
      factory: ({ discoveryApi, fetchApi }) =>
        new BrunoClient({ discoveryApi, fetchApi }),
    }),
});
