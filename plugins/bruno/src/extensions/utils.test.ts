import { Entity } from '@backstage/catalog-model';
import { ORIGIN_ANNOTATION } from '@usebruno/backstage-plugin-bruno-common';
import { isApiEntity, isBrunoEntity, isUiBrunoEntity } from './utils';

const entity = (kind: string, origin?: string): Entity => ({
  apiVersion: 'v1',
  kind,
  metadata: {
    name: 'x',
    ...(origin && { annotations: { [ORIGIN_ANNOTATION]: origin } }),
  },
});

describe('entity filters', () => {
  it('matches API entities regardless of case', () => {
    expect(isApiEntity(entity('API'))).toBe(true);
    expect(isApiEntity(entity('api'))).toBe(true);
    expect(isApiEntity(entity('Bruno'))).toBe(false);
  });

  it('matches Bruno entities regardless of case', () => {
    expect(isBrunoEntity(entity('Bruno'))).toBe(true);
    expect(isBrunoEntity(entity('BRUNO'))).toBe(true);
    expect(isBrunoEntity(entity('API'))).toBe(false);
  });

  it('matches only Bruno entities created in the UI', () => {
    expect(isUiBrunoEntity(entity('Bruno', 'ui'))).toBe(true);
    expect(isUiBrunoEntity(entity('bruno', 'ui'))).toBe(true);
    expect(isUiBrunoEntity(entity('Bruno', 'descriptor'))).toBe(false);
    expect(isUiBrunoEntity(entity('Bruno'))).toBe(false);
    expect(isUiBrunoEntity(entity('API', 'ui'))).toBe(false);
  });
});
