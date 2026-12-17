import { buildEntity, describeOrigin, disambiguationAdvice } from './utils';

describe('describeOrigin', () => {
  it('describes each origin', () => {
    expect(describeOrigin('config')).toBe('app-config.yaml');
    expect(describeOrigin('ui')).toBe('added from the Bruno UI');
  });
});

describe('disambiguationAdvice', () => {
  it('advises the losing ui entry against a config entry', () => {
    expect(disambiguationAdvice('ui', 'config')).toContain(
      'Remove the collection from the Bruno dashboard',
    );
  });

  it('advises the losing config entry against a ui entry', () => {
    expect(disambiguationAdvice('config', 'ui')).toBe(
      'Set `name:` on the bruno.collections entry to disambiguate.',
    );
  });

  it('advises two ui entries', () => {
    expect(disambiguationAdvice('ui', 'ui')).toBe(
      'Remove one of the two collections from the Bruno dashboard.',
    );
  });

  it('advises two config entries', () => {
    expect(disambiguationAdvice('config', 'config')).toBe(
      'Set `name:` on one of the two bruno.collections entries to disambiguate.',
    );
  });
});

describe('buildEntity', () => {
  it('builds a full entity', () => {
    expect(
      buildEntity({
        name: 'pets',
        title: 'Pets',
        url: 'https://github.com/o/r/tree/main/pets',
        partOf: ['api:pets'],
        owner: 'group:team',
        origin: 'ui',
      }),
    ).toEqual({
      apiVersion: 'usebruno.com/v1alpha1',
      kind: 'Bruno',
      metadata: {
        name: 'pets',
        title: 'Pets',
        tags: ['bruno'],
        annotations: {
          'backstage.io/managed-by-location':
            'url:https://github.com/o/r/tree/main/pets',
          'backstage.io/managed-by-origin-location':
            'url:https://github.com/o/r/tree/main/pets',
          'backstage.io/edit-url': '',
          'backstage.io/source-location':
            'url:https://github.com/o/r/tree/main/pets/',
          'usebruno.com/origin': 'ui',
        },
      },
      spec: {
        type: 'collection',
        url: 'https://github.com/o/r/tree/main/pets',
        owner: 'group:team',
        partOf: ['api:pets'],
      },
    });
  });

  it('omits empty optional fields', () => {
    const entity = buildEntity({
      name: 'pets',
      url: 'https://x/pets',
      partOf: [],
      origin: 'config',
    });
    expect(entity.metadata).not.toHaveProperty('title');
    expect(entity.metadata.annotations).not.toHaveProperty(
      'backstage.io/edit-url',
    );
    expect(entity.spec).toEqual({
      type: 'collection',
      url: 'https://x/pets',
    });
  });

  it.each(['ui', 'config'] as const)(
    'sets an empty edit-url for %s collections',
    origin => {
      const entity = buildEntity({
        name: 'pets',
        url: 'https://x/pets',
        partOf: [],
        origin,
      });
      expect(entity.metadata.annotations?.['backstage.io/edit-url']).toBe('');
    },
  );
});
