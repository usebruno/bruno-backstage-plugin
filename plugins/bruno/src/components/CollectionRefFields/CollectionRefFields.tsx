import { useMemo, useState } from 'react';
import { Box, makeStyles, TextField, Typography } from '@material-ui/core';
import { Entity, stringifyEntityRef } from '@backstage/catalog-model';
import {
  CatalogAutocomplete,
  entityPresentationSnapshot,
} from '@backstage/plugin-catalog-react';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
import useCatalogOptions from '../../hooks/useCatalogOptions';
import { validateEntityName, validateEntityTitle } from '../../lib/entityName';
import { brunoTranslationRef } from '../../translation';

const useStyles = makeStyles(theme => ({
  field: {
    marginTop: theme.spacing(2),
  },
  hint: {
    marginTop: theme.spacing(0.5),
  },
}));

const API_KINDS = ['API'];
const OWNER_KINDS = ['Group', 'User'];

function optionLabel(entity: Entity, defaultKind: string): string {
  const profile = entity.spec?.profile as { displayName?: string } | undefined;
  return (
    entity.metadata.title ??
    profile?.displayName ??
    entityPresentationSnapshot(entity, { defaultKind }).primaryTitle
  );
}

function isSameEntity(option: Entity, value: Entity): boolean {
  return stringifyEntityRef(option) === stringifyEntityRef(value);
}

function excludeSelected(entities: Entity[], selected: Entity[]): Entity[] {
  const refs = new Set(selected.map(entity => stringifyEntityRef(entity)));
  return [...entities.filter(entity => !refs.has(stringifyEntityRef(entity)))];
}

function searchTerm(value: string, reason: string): string {
  return reason === 'input' ? value : '';
}

const keepServerResults = (entities: Entity[]) => entities;

interface CollectionRefFieldsProps {
  name: string;
  title: string;
  setName?: (name: string) => void;
  setTitle: (title: string) => void;
  nameDisabled?: boolean;
  partOf: Entity[];
  owner: Entity | null;
  setPartOf: (partOf: Entity[]) => void;
  setOwner: (owner: Entity | null) => void;
  disabled?: boolean;
}

const CollectionRefFields: React.FC<CollectionRefFieldsProps> = ({
  name,
  title,
  setName,
  setTitle,
  nameDisabled,
  partOf,
  owner,
  setPartOf,
  setOwner,
  disabled,
}) => {
  const classes = useStyles();
  const { t } = useTranslationRef(brunoTranslationRef);
  const [apiSearchTerm, setApiSearchTerm] = useState('');
  const [ownerSearchTerm, setOwnerSearchTerm] = useState('');
  const apis = useCatalogOptions(API_KINDS, apiSearchTerm);
  const owners = useCatalogOptions(OWNER_KINDS, ownerSearchTerm);
  const nameError = validateEntityName(name, t);
  const titleError = validateEntityTitle(title, t);

  const apiOptions = useMemo(
    () => excludeSelected(apis.entities, partOf),
    [apis.entities, partOf],
  );
  const ownerOptions = useMemo(
    () => excludeSelected(owners.entities, owner ? [owner] : []),
    [owners.entities, owner],
  );

  return (
    <>
      <TextField
        id="bruno-collection-name"
        fullWidth
        required
        variant="outlined"
        label={t('collectionFields.name.label')}
        value={name}
        disabled={disabled || nameDisabled}
        error={!nameDisabled && !!name && !!nameError}
        helperText={
          nameDisabled
            ? t('collectionFields.name.disabledHelper')
            : (name && nameError) ?? t('collectionFields.name.helper')
        }
        onChange={event => setName?.(event.target.value)}
      />
      <Box className={classes.field}>
        <TextField
          id="bruno-collection-title"
          fullWidth
          required
          variant="outlined"
          label={t('collectionFields.title.label')}
          placeholder={t('collectionFields.title.placeholder')}
          value={title}
          disabled={disabled}
          error={!!titleError}
          helperText={titleError ?? t('collectionFields.title.helper')}
          onChange={event => setTitle(event.target.value)}
        />
      </Box>
      <Box className={classes.field}>
        <CatalogAutocomplete<Entity, true>
          multiple
          disableCloseOnSelect
          name="part-of"
          label={t('collectionFields.partOf.label')}
          options={apiOptions}
          value={partOf}
          loading={apis.loading}
          disabled={disabled}
          filterOptions={keepServerResults}
          getOptionLabel={option => optionLabel(option, 'API')}
          getOptionSelected={isSameEntity}
          onInputChange={(_event, value, reason) =>
            setApiSearchTerm(searchTerm(value, reason))
          }
          onChange={(_event, value) => setPartOf([...value])}
          TextFieldProps={{
            placeholder: t('collectionFields.partOf.placeholder'),
          }}
        />
        <Typography
          variant="body2"
          color={apis.error ? 'error' : 'textSecondary'}
          className={classes.hint}
        >
          {apis.error
            ? t('collectionFields.partOf.loadError', { error: apis.error })
            : t('collectionFields.partOf.helper')}
        </Typography>
      </Box>
      <Box className={classes.field}>
        <CatalogAutocomplete<Entity>
          name="owner"
          label={t('collectionFields.owner.label')}
          options={ownerOptions}
          value={owner}
          loading={owners.loading}
          disabled={disabled}
          filterOptions={keepServerResults}
          getOptionLabel={option => optionLabel(option, 'Group')}
          getOptionSelected={isSameEntity}
          onInputChange={(_event, value, reason) =>
            setOwnerSearchTerm(searchTerm(value, reason))
          }
          onChange={(_event, value) => setOwner(value ?? null)}
          TextFieldProps={{
            placeholder: t('collectionFields.owner.placeholder'),
            required: true,
          }}
        />
        <Typography
          variant="body2"
          color={owners.error ? 'error' : 'textSecondary'}
          className={classes.hint}
        >
          {owners.error
            ? t('collectionFields.owner.loadError', { error: owners.error })
            : t('collectionFields.owner.helper')}
        </Typography>
      </Box>
    </>
  );
};

export default CollectionRefFields;
