declare module 'pluralize' {
  interface Pluralize {
    (word: string, count?: number, inclusive?: boolean): string;
    addIrregularRule(single: string, plural: string): void;
  }
  const pluralize: Pluralize;
  export default pluralize;
}
