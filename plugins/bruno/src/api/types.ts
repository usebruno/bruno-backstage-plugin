import { CollectionManifest } from '@usebruno/backstage-plugin-bruno-common';

export type ProbeResponse =
  | { status: 'empty' }
  | { status: 'invalid'; message: string }
  | { status: 'probing' }
  | { status: 'found'; manifest: CollectionManifest }
  | { status: 'no-manifest' }
  | { status: 'unreadable'; message: string };
