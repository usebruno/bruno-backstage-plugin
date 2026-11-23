declare module '@usebruno/converters' {
  export function brunoToOpenCollection(collection: unknown): {
    info?: { name?: string; version?: string; [key: string]: unknown };
    extensions?: { bruno?: Record<string, unknown>; [key: string]: unknown };
    [key: string]: unknown;
  };
}
