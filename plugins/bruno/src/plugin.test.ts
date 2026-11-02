import pluralize from 'pluralize';
import { brunoPlugin } from './plugin';
import { brunoApiRef } from './api/BrunoApi';
import {
  addBrunoEntityRouteRef,
  brunoDashboardRouteRef,
  catalogIndexRouteRef,
} from './routes';

describe('brunoPlugin', () => {
  it('registers the plugin with the bruno id', () => {
    expect(brunoPlugin.getId()).toBe('bruno');
  });

  it('exposes the dashboard and add routes', () => {
    expect(brunoPlugin.routes).toEqual({
      brunoDashboard: brunoDashboardRouteRef,
      addBrunoEntity: addBrunoEntityRouteRef,
    });
  });

  it('exposes the catalog index external route', () => {
    expect(brunoPlugin.externalRoutes).toEqual({
      catalogIndex: catalogIndexRouteRef,
    });
  });

  it('provides the Bruno API factory', () => {
    const apiRefs = Array.from(brunoPlugin.getApis()).map(
      factory => factory.api,
    );
    expect(apiRefs).toContain(brunoApiRef);
  });

  it('pluralizes the Bruno kind as Bruno collections', () => {
    expect(pluralize('Bruno')).toBe('Bruno collections');
    expect(pluralize('Component')).toBe('Components');
  });
});
