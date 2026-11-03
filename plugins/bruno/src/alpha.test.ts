import pluralize from 'pluralize';
import plugin, { brunoTranslationRef } from './alpha';
import {
  addBrunoEntityRouteRef,
  brunoDashboardRouteRef,
  catalogIndexRouteRef,
} from './routes';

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

  it('exposes the dashboard and add routes', () => {
    expect(plugin.routes).toEqual({
      brunoDashboard: brunoDashboardRouteRef,
      addBrunoEntity: addBrunoEntityRouteRef,
    });
  });

  it.each([
    'entity-card:bruno/collections',
    'entity-card:bruno/collection-info',
    'entity-card:bruno/bruno-collection-related-apis',
    'entity-content:bruno/collection',
    'entity-content:bruno/api-collection',
    'page:bruno/bruno-dashboard-page',
    'page:bruno/add-bruno-entity-page',
    'entity-context-menu-item:bruno/edit-ui-collection',
    'entity-context-menu-item:bruno/delete-ui-collection',
    'api:bruno/bruno',
  ])('registers the %s extension', id => {
    const getExtension = plugin.getExtension as (
      extensionId: string,
    ) => unknown;
    expect(getExtension.call(plugin, id)).toBeDefined();
  });

  it('exports the translation ref', () => {
    expect(brunoTranslationRef.id).toBe('plugin.bruno');
  });
});
