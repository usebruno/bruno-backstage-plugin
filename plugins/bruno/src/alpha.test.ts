import pluralize from 'pluralize';
import plugin from './alpha';
import { catalogIndexRouteRef } from './routes';

describe('bruno', () => {
  it('exports the frontend plugin as the alpha default', () => {
    expect(plugin.$$type).toBe('@backstage/FrontendPlugin');
    expect(plugin.pluginId).toBe('bruno');
  });

  it('exposes the catalog index external route', () => {
    expect(plugin.externalRoutes).toEqual({
      catalogIndex: catalogIndexRouteRef,
    });
  });

  it('pluralizes the Bruno kind as Bruno collections', () => {
    expect(pluralize('Bruno')).toBe('Bruno collections');
    expect(pluralize('Component')).toBe('Components');
  });
});
