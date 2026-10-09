import { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Button,
  makeStyles,
  TextField,
  Typography,
} from '@material-ui/core';
import { Entity, stringifyEntityRef } from '@backstage/catalog-model';
import { useApi } from '@backstage/frontend-plugin-api';
import {
  CatalogAutocomplete,
  catalogApiRef,
  entityPresentationSnapshot,
} from '@backstage/plugin-catalog-react';
import useCatalogOptions from '../../hooks/useCatalogOptions';
import { CollectionDetailsState } from '../../hooks/useCollectionDetails';
import { validateEntityName, validateEntityTitle } from '../../lib/entityName';

const useStyles = makeStyles(theme => ({
  field: {
    marginTop: theme.spacing(2),
  },
  hint: {
    marginTop: theme.spacing(0.5),
  },
  actions: {
    display: 'flex',
    marginTop: theme.spacing(3),
    '& > * + *': {
      marginLeft: theme.spacing(1),
    },
  },
}));

interface CollectionMetaFieldsProps {
  collectionDetails: CollectionDetailsState;
  initialPartOf?: string;
  onBack: () => void;
  onNext: () => void;
}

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

const CollectionMetaFields: React.FC<CollectionMetaFieldsProps> = ({
  collectionDetails,
  initialPartOf,
  onBack,
  onNext,
}) => {
  const { name, title, setName, setTitle, owner, setOwner, setPartOf, partOf } =
    collectionDetails;
  const classes = useStyles();
  const catalogApi = useApi(catalogApiRef);
  const [apiSearchTerm, setApiSearchTerm] = useState('');
  const [ownerSearchTerm, setOwnerSearchTerm] = useState('');
  const apis = useCatalogOptions(API_KINDS, apiSearchTerm);
  const owners = useCatalogOptions(OWNER_KINDS, ownerSearchTerm);
  const nameError = validateEntityName(name);
  const titleError = validateEntityTitle(title);
  const ownerError = owner ? undefined : 'An owner is required.';
  const canContinue = !nameError && !titleError && !ownerError;

  useEffect(() => {
    if (!initialPartOf || partOf.length > 0) {
      return undefined;
    }
    let cancelled = false;
    catalogApi
      .getEntityByRef(initialPartOf)
      .then(entity => {
        if (!cancelled && entity?.kind.toLocaleLowerCase('en-US') === 'api') {
          setPartOf([entity]);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [catalogApi, initialPartOf, partOf.length, setPartOf]);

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
        label="Entity name"
        value={name}
        error={!!name && !!nameError}
        helperText={
          (name && nameError) ??
          'Permanent: renaming the entity later creates a new one.'
        }
        onChange={event => setName(event.target.value)}
      />
      <Box className={classes.field}>
        <TextField
          id="bruno-collection-title"
          fullWidth
          required
          variant="outlined"
          label="Display title"
          placeholder="The name to show for this collection"
          value={title}
          error={!!titleError}
          helperText={titleError ?? 'Shown in the catalog instead of the name.'}
          onChange={event => setTitle(event.target.value)}
        />
      </Box>
      <Box className={classes.field}>
        <CatalogAutocomplete<Entity, true>
          multiple
          disableCloseOnSelect
          name="part-of"
          label="Part of (APIs)"
          options={apiOptions}
          value={partOf}
          loading={apis.loading}
          filterOptions={keepServerResults}
          getOptionLabel={option => optionLabel(option, 'API')}
          getOptionSelected={isSameEntity}
          onInputChange={(_event, value, reason) =>
            setApiSearchTerm(searchTerm(value, reason))
          }
          onChange={(_event, value) => setPartOf([...value])}
          TextFieldProps={{ placeholder: 'Search API entities' }}
        />
        <Typography
          variant="body2"
          color={apis.error ? 'error' : 'textSecondary'}
          className={classes.hint}
        >
          {apis.error
            ? `Could not load API entities: ${apis.error}`
            : 'Each API becomes an entry in spec.partOf.'}
        </Typography>
      </Box>
      <Box className={classes.field}>
        <CatalogAutocomplete<Entity>
          name="owner"
          label="Owner"
          options={ownerOptions}
          value={owner}
          loading={owners.loading}
          filterOptions={keepServerResults}
          getOptionLabel={option => optionLabel(option, 'Group')}
          getOptionSelected={isSameEntity}
          onInputChange={(_event, value, reason) =>
            setOwnerSearchTerm(searchTerm(value, reason))
          }
          onChange={(_event, value) => setOwner(value ?? null)}
          TextFieldProps={{
            placeholder: 'Search users and groups',
            required: true,
          }}
        />
        <Typography
          variant="body2"
          color={owners.error ? 'error' : 'textSecondary'}
          className={classes.hint}
        >
          {owners.error
            ? `Could not load owners: ${owners.error}`
            : 'The user or group responsible for this collection.'}
        </Typography>
      </Box>
      <Box className={classes.actions}>
        <Button onClick={onBack}>Back</Button>
        <Button variant="contained" disabled={!canContinue} onClick={onNext}>
          Next
        </Button>
      </Box>
    </>
  );
};

export default CollectionMetaFields;
