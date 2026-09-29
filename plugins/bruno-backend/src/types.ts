import { Entity } from '@backstage/catalog-model';

export interface BrunoEntity extends Entity {
  apiVersion: 'usebruno.com/v1alpha1';
  kind: 'Bruno';
  spec: {
    type: string;
    owner?: string;
    url?: string;
    partOf?: string[];
    definition?: string;
    requestCount?: number;
  };
}

export interface TreeIdentity {
  httpEtag: string | null;
  commit: string | null;
}

export interface BrunoCollectionConfig {
  name: string;
  title?: string;
  type: 'url';
  url: string;
  partOf: string[];
  owner?: string;
}
