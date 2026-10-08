import {
  BRUNO_API_VERSION,
  brunoEntityV1alpha1Schema,
  brunoEntityValidator,
} from './BrunoEntitySchema';

describe('brunoEntityV1alpha1Schema', () => {
  it('validates its own example', () => {
    const [example] = brunoEntityV1alpha1Schema.examples;
    expect(example.apiVersion).toBe(BRUNO_API_VERSION);
    expect(brunoEntityValidator(example)).toEqual(example);
  });

  it('only requires spec.type', () => {
    const entity = {
      apiVersion: BRUNO_API_VERSION,
      kind: 'Bruno',
      metadata: { name: 'x' },
      spec: { type: 'bruno-collection' },
    };
    expect(brunoEntityValidator(entity)).toEqual(entity);
  });

  it('rejects a negative requestCount', () => {
    expect(() =>
      brunoEntityValidator({
        apiVersion: BRUNO_API_VERSION,
        kind: 'Bruno',
        metadata: { name: 'x' },
        spec: { type: 'bruno-collection', requestCount: -1 },
      }),
    ).toThrow();
  });
});
