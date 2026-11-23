import { useMemo, useState } from 'react';
import {
  Box,
  CircularProgress,
  makeStyles,
  TextField,
  Typography,
} from '@material-ui/core';
import { Autocomplete, AutocompleteRenderInputParams } from '@material-ui/lab';
import { Entity, stringifyEntityRef } from '@backstage/catalog-model';
import { entityPresentationSnapshot } from '@backstage/plugin-catalog-react';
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

// Selected values stay in the options so MUI can match them; filterSelectedOptions hides them.
function withSelected(entities: Entity[], selected: Entity[]): Entity[] {
  const refs = new Set(selected.map(entity => stringifyEntityRef(entity)));
  return [
    ...selected,
    ...entities.filter(entity => !refs.has(stringifyEntityRef(entity))),
  ];
}

function searchTerm(value: string, reason: string): string {
  return reason === 'input' ? value : '';
}

const keepServerResults = (entities: Entity[]) => entities;

function renderSearchInput(
  params: AutocompleteRenderInputParams,
  options: {
    label: string;
    placeholder: string;
    loading: boolean;
    required?: boolean;
  },
) {
  return (
    <TextField
      {...params}
      variant="outlined"
      label={options.label}
      placeholder={options.placeholder}
      required={options.required}
      InputProps={{
        ...params.InputProps,
        endAdornment: (
          <>
            {options.loading && <CircularProgress size={16} />}
            {params.InputProps.endAdornment}
          </>
        ),
      }}
    />
  );
}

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
    () => withSelected(apis.entities, partOf),
    [apis.entities, partOf],
  );
  const ownerOptions = useMemo(
    () => withSelected(owners.entities, owner ? [owner] : []),
    [owners.entities, owner],
  );

  return (
    <>
      <TextField
        id="bruno-collection-name"
        data-testid="bruno-fields-name"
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
            : (name && nameError) || t('collectionFields.name.helper')
        }
        onChange={event => setName?.(event.target.value)}
      />
      <Box className={classes.field}>
        <TextField
          id="bruno-collection-title"
          data-testid="bruno-fields-title"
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
        <Autocomplete<Entity, true>
          id="bruno-collection-part-of"
          data-testid="bruno-fields-part-of"
          multiple
          disableCloseOnSelect
          options={apiOptions}
          value={partOf}
          loading={apis.loading}
          disabled={disabled}
          filterOptions={keepServerResults}
          filterSelectedOptions
          getOptionLabel={option => optionLabel(option, 'API')}
          getOptionSelected={isSameEntity}
          onInputChange={(_event, value, reason) =>
            setApiSearchTerm(searchTerm(value, reason))
          }
          onChange={(_event, value) => setPartOf([...value])}
          renderInput={params =>
            renderSearchInput(params, {
              label: t('collectionFields.partOf.label'),
              placeholder: t('collectionFields.partOf.placeholder'),
              loading: apis.loading,
            })
          }
        />
        <Typography
          variant="body2"
          color={apis.error ? 'error' : 'textSecondary'}
          className={classes.hint}
          data-testid="bruno-fields-part-of-hint"
        >
          {apis.error
            ? t('collectionFields.partOf.loadError', { error: apis.error })
            : t('collectionFields.partOf.helper')}
        </Typography>
      </Box>
      <Box className={classes.field}>
        <Autocomplete<Entity>
          id="bruno-collection-owner"
          data-testid="bruno-fields-owner"
          options={ownerOptions}
          value={owner}
          loading={owners.loading}
          disabled={disabled}
          filterOptions={keepServerResults}
          filterSelectedOptions
          getOptionLabel={option => optionLabel(option, 'Group')}
          getOptionSelected={isSameEntity}
          onInputChange={(_event, value, reason) =>
            setOwnerSearchTerm(searchTerm(value, reason))
          }
          onChange={(_event, value) => setOwner(value ?? null)}
          renderInput={params =>
            renderSearchInput(params, {
              label: t('collectionFields.owner.label'),
              placeholder: t('collectionFields.owner.placeholder'),
              loading: owners.loading,
              required: true,
            })
          }
        />
        <Typography
          variant="body2"
          color={owners.error ? 'error' : 'textSecondary'}
          className={classes.hint}
          data-testid="bruno-fields-owner-hint"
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
