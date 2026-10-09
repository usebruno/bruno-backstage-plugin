import { makeValidator } from '@backstage/catalog-model';

export const MAX_ENTITY_NAME_LENGTH = 63;
export const MAX_ENTITY_TITLE_LENGTH = 255;

const validators = makeValidator();

export function validateEntityName(name: string): string | undefined {
  if (!name) {
    return 'An entity name is required.';
  }
  if (!validators.isValidEntityName(name)) {
    return (
      `Use up to ${MAX_ENTITY_NAME_LENGTH} letters, digits, dashes, ` +
      'underscores and dots, starting and ending with a letter or digit.'
    );
  }
  return undefined;
}

export function validateEntityTitle(title: string): string | undefined {
  if (!title.trim()) {
    return 'A display title is required.';
  }
  if (title.length > MAX_ENTITY_TITLE_LENGTH) {
    return `A title is at most ${MAX_ENTITY_TITLE_LENGTH} characters.`;
  }
  return undefined;
}
