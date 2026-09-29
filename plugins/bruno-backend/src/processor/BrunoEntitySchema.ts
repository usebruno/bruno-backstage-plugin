import { entityKindSchemaValidator } from '@backstage/catalog-model';
import { BrunoEntity } from '../types';

export const BRUNO_API_VERSION = 'usebruno.com/v1alpha1';

export const brunoEntityV1alpha1Schema = {
  $schema: 'http://json-schema.org/draft-07/schema',
  $id: 'BrunoV1alpha1',
  description:
    'A Bruno API collection: a set of .bru requests, environments and docs stored in source control.',
  examples: [
    {
      apiVersion: BRUNO_API_VERSION,
      kind: 'Bruno',
      metadata: {
        name: 'my-bruno-collection',
        description: 'My sample Bruno Collection Entity',
      },
      spec: {
        type: 'bruno-collection',
        owner: 'guests',
        url: 'https://github.com/bruno-collections/github-rest-api-collection',
        partOf: ['api:default/github-rest-api'],
        definition: 'opencollection: 1.0.0\ninfo:\n  name: My Collection\n',
      },
    },
  ],
  allOf: [
    { $ref: 'Entity' },
    {
      type: 'object',
      required: ['spec'],
      properties: {
        apiVersion: { enum: [BRUNO_API_VERSION] },
        kind: { enum: ['Bruno'] },
        spec: {
          type: 'object',
          required: ['type', 'url'],
          properties: {
            type: {
              type: 'string',
              description: 'The type of Bruno entity.',
              examples: ['bruno-collection'],
              minLength: 1,
            },
            owner: {
              type: 'string',
              description:
                'An entity reference to the owner of the collection.',
              examples: ['guests', 'group:platform', 'user:jane.doe'],
              minLength: 1,
            },
            url: {
              type: 'string',
              description:
                'Source-control URL of the collection (a tree or blob URL on a host configured under `integrations`).',
              examples: [
                'https://github.com/bruno-collections/github-rest-api-collection',
              ],
              minLength: 1,
            },
            partOf: {
              type: 'array',
              description:
                'Entity references to API entities this collection is part of.',
              items: { type: 'string', minLength: 1 },
              examples: [['api:default/github-rest-api']],
            },
            definition: {
              type: 'string',
              description:
                'The generated OpenCollection YAML for the whole collection. ' +
                'Written by the processor; any authored value is overwritten. ' +
                'Absent when generation failed or the collection exceeded ' +
                '`bruno.definition.maxBytes`.',
              examples: [
                'opencollection: 1.0.0\ninfo:\n  name: My Collection\n',
              ],
            },
            // Same reasoning as `definition`: derived, optional, and never
            // required — a degraded entity has neither and must still validate.
            requestCount: {
              type: 'integer',
              description:
                'Number of executable requests in the collection. Written by ' +
                'the processor; any authored value is overwritten.',
              minimum: 0,
              examples: [42],
            },
          },
        },
      },
    },
  ],
};

export const brunoEntityValidator = entityKindSchemaValidator<BrunoEntity>(
  brunoEntityV1alpha1Schema,
);
