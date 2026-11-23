import { makeValidator } from '@backstage/catalog-model';
import {
  MAX_ENTITY_NAME_LENGTH,
  MAX_ENTITY_TITLE_LENGTH,
} from '@usebruno/backstage-plugin-bruno-common';
import { BrunoTranslationFunction } from '../translation';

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
