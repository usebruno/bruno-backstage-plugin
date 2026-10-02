export interface Config {
  bruno?: {
    cacheTtlSeconds?: number;
    failureTtlSeconds?: number;
    maxCacheSize?: number;
  };
}
