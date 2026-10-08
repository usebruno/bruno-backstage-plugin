import pluralize from 'pluralize';
import { brunoPlugin } from './plugin';

describe('bruno', () => {
  it('should export plugin', () => {
    expect(brunoPlugin).toBeDefined();
  });

  it('pluralizes the Bruno kind as Bruno collections', () => {
    expect(pluralize('Bruno')).toBe('Bruno collections');
    expect(pluralize('Component')).toBe('Components');
  });
});
