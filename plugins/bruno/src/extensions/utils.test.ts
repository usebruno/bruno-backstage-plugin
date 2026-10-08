import { Entity } from '@backstage/catalog-model';
import { isApiEntity, isBrunoEntity } from './utils';

const entity = (kind: string): Entity => ({
  apiVersion: 'v1',
  kind,
  metadata: { name: 'x' },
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
});
