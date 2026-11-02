export interface BrunoConfig {
  cacheTtlSeconds?: number;
  failureTtlSeconds?: number;
  /**
   * @visibility frontend
   */
  allowRuntimeWrites?: boolean;
  /**
   * Extra frontend origins, on top of app.baseUrl, that may embed the
   * collection docs iframe and post theme messages to it. Exact origins only.
   */
  extraAllowedOrigins?: string[];
  collections?: Array<{
    type: 'url';
    url: string;
    name: string;
    title?: string;
    partOf?: string | string[];
    owner?: string;
  }>;
}
