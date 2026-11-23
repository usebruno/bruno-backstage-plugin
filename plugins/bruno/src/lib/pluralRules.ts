import pluralize from 'pluralize';

export function addBrunoPluralRule(): void {
  pluralize.addIrregularRule('bruno', 'bruno collections');
}
