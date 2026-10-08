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
