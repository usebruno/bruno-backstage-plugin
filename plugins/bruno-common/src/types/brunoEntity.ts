import { Entity, EntityMeta } from '@backstage/catalog-model';

interface BrunoMeta extends EntityMeta {
  version?: string;
}

export interface BrunoEntity extends Entity {
  apiVersion: 'usebruno.com/v1alpha1';
  kind: 'Bruno';
  metadata: BrunoMeta;
  spec: {
    type: string;
    owner?: string;
    url?: string;
    partOf?: string[];
    definition?: string;
    requestCount?: number;
  };
}

export type BrunoOrigin = 'descriptor' | 'config' | 'ui' | 'file';
