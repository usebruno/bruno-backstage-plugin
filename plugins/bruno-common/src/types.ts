import { Entity } from '@backstage/catalog-model';

export interface BrunoEntity extends Entity {
  apiVersion: 'usebruno.com/v1alpha1';
  kind: 'Bruno';
  spec: {
    type: string;
    owner?: string;
    url?: string;
    version?: string;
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
