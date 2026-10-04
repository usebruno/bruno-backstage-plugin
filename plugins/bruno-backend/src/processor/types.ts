export interface RuntimeLinkReader {
  refsFor(collectionRef: string): Promise<string[]>;
}
