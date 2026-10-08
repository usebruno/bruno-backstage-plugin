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

export interface BrunoConfig {
  cacheTtlSeconds?: number;
  failureTtlSeconds?: number;
  maxCacheSize?: number;
  /**
   * @visibility frontend
   */
  allowRuntimeWrites?: boolean;
  collections?: Array<{
    type: 'url';
    url: string;
    name: string;
    title?: string;
    partOf?: string | string[];
    owner?: string;
  }>;
  schedule?: {
    frequencySeconds?: number;
    timeoutSeconds?: number;
  };
}
