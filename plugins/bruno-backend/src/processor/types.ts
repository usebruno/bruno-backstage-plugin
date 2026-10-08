export interface RuntimeLink {
  collectionRef: string;
  apiRef: string;
}

export interface RuntimeLinkReader {
  list(): Promise<RuntimeLink[]>;
}
