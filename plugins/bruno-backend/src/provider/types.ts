type SourceOrigin = 'config' | 'ui';

/** One collection to emit, from any of the sources, before any guard has run. */
type SourceEntry = {
  url: string;
  name: string;
  /** An authored `metadata.title`. Only a UI-created row has one. */
  title?: string;
  partOf: string[];
  owner?: string;
  origin: SourceOrigin;
};
