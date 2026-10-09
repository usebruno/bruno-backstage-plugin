export const BRUNO_KIND = 'Bruno';

export type INGESTION_FLOW =
  | 'PULL_REQUEST_CREATION'
  | 'ADD_DIRECTLY_TO_CATALOG';

export const IngestionFlowText: Record<INGESTION_FLOW, string> = {
  PULL_REQUEST_CREATION: 'Create Pull Request',
  ADD_DIRECTLY_TO_CATALOG: 'Add Entity directly to catalog',
};
