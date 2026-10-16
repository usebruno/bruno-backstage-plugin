export const BRUNO_KIND = 'Bruno';

export type INGESTION_FLOW =
  | 'PULL_REQUEST_CREATION'
  | 'ADD_DIRECTLY_TO_CATALOG';

export const INGESTION_FLOW_KEYS = {
  PULL_REQUEST_CREATION: 'pullRequest',
  ADD_DIRECTLY_TO_CATALOG: 'addToCatalog',
} as const satisfies Record<INGESTION_FLOW, string>;
