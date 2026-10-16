import { makeValidator } from '@backstage/catalog-model';
import { BrunoTranslationFunction } from '../translation';

export const MAX_ENTITY_NAME_LENGTH = 63;
export const MAX_ENTITY_TITLE_LENGTH = 255;

const validators = makeValidator();

export function validateEntityName(
  name: string,
  t: BrunoTranslationFunction,
): string | undefined {
  if (!name) {
    return t('validation.entityNameRequired');
  }
  if (!validators.isValidEntityName(name)) {
    return t('validation.entityNameInvalid', {
      max: String(MAX_ENTITY_NAME_LENGTH),
    });
  }
  return undefined;
}

export function validateEntityTitle(
  title: string,
  t: BrunoTranslationFunction,
): string | undefined {
  if (!title.trim()) {
    return t('validation.entityTitleRequired');
  }
  if (title.length > MAX_ENTITY_TITLE_LENGTH) {
    return t('validation.entityTitleTooLong', {
      max: String(MAX_ENTITY_TITLE_LENGTH),
    });
  }
  return undefined;
}
