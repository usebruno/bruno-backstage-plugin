import pluralize from 'pluralize';
import plugin from './alpha';

describe('bruno', () => {
  it('exports the frontend plugin as the alpha default', () => {
    expect(plugin.$$type).toBe('@backstage/FrontendPlugin');
    expect(plugin.pluginId).toBe('bruno');
  });

  it('pluralizes the Bruno kind as Bruno collections', () => {
    expect(pluralize('Bruno')).toBe('Bruno collections');
    expect(pluralize('Component')).toBe('Components');
  });
});
