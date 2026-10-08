export interface Config {
  bruno?: {
    cacheTtlSeconds?: number;
    failureTtlSeconds?: number;
    maxCacheSize?: number;
    /**
     * @visibility frontend
     */
    allowRuntimeWrites?: boolean;
    collections?: Array<{
      type: 'url';
      name: string;
      title?: string;
      url: string;
      partOf?: string | string[];
      owner?: string;
    }>;
    schedule?: {
      frequencySeconds?: number;
      timeoutSeconds?: number;
    };
  };
}
