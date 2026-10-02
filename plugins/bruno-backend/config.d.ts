export interface Config {
  bruno?: {
    cacheTtlSeconds?: number;
    failureTtlSeconds?: number;
    maxCacheSize?: number;
    collections?: Array<{
      type: 'url';
      name: string;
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
