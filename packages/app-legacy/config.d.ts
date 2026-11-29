export interface Config {
  app?: {
    /** @visibility frontend */
    signInProviders?: Array<'guest' | 'github'>;
  };
}
