import { useState } from 'react';
import {
  Box,
  Button,
  CircularProgress,
  makeStyles,
  Typography,
} from '@material-ui/core';
import GetAppIcon from '@material-ui/icons/GetApp';
import { useApi } from '@backstage/frontend-plugin-api';
import { AddCollectionResponse } from '@usebruno/backstage-plugin-bruno-common';
import { brunoApiRef } from '../../api/BrunoApi';
import { CollectionDetails } from '../../hooks/useCollectionDetails';
import useCatalogInfo from '../../hooks/useCatalogInfo';
import { downloadFile } from '../../lib/downloadFile';
import { errorMessage } from '../../lib/errorMessage';
import { StructuredMetadataTable } from '@backstage/core-components';
import { stringifyEntityRef } from '@backstage/catalog-model';
import { BRUNO_KIND } from '../../constants';

const CATALOG_FILENAME = 'catalog-info.yaml';

const useStyles = makeStyles(theme => ({
  section: {
    marginTop: theme.spacing(2),
  },
  actions: {
    display: 'flex',
    alignItems: 'center',
    marginTop: theme.spacing(3),
    '& > * + *': {
      marginLeft: theme.spacing(1),
    },
  },
  fields: {
    marginTop: theme.spacing(2),
  },
}));

const EMPTY_VALUE = '—';

interface CreateRuntimeEntityFlowProps {
  collectionUrl: string;
  collectionDetails: CollectionDetails;
  onBack: () => void;
  onCreated: (entity: AddCollectionResponse) => void;
}

const CreateRuntimeEntityFlow: React.FC<CreateRuntimeEntityFlowProps> = ({
  collectionUrl,
  collectionDetails,
  onBack,
  onCreated,
}) => {
  const classes = useStyles();
  const brunoApi = useApi(brunoApiRef);
  const { name, title, partOf, owner } = collectionDetails;
  const { ownerRef, partOfRefs, yaml } = useCatalogInfo(collectionDetails);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const createEntity = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const entity = await brunoApi.addCollection({
        name,
        title,
        url: collectionUrl,
        owner: ownerRef,
        partOf: partOfRefs,
      });
      onCreated(entity);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Box className={classes.fields}>
        <StructuredMetadataTable
          dense
          metadata={{
            URL: collectionUrl ?? EMPTY_VALUE,
            Entity: stringifyEntityRef({
              kind: BRUNO_KIND,
              namespace: 'default',
              name,
            }),
            Name: name,
            Title: title,
            'Part of':
              partOf.length > 0
                ? partOf.map(api => stringifyEntityRef(api))
                : EMPTY_VALUE,
            Owner: owner ? stringifyEntityRef(owner) : EMPTY_VALUE,
          }}
        />
      </Box>
      <Box className={classes.section}>
        <Typography variant="body2">
          The collection is registered with this Backstage instance, and the
          repository stays untouched.
        </Typography>
      </Box>

      {error && (
        <Typography variant="body2" color="error" className={classes.section}>
          Could not create the Bruno entity: {error}
        </Typography>
      )}

      <Box className={classes.actions}>
        <Button disabled={submitting} onClick={onBack}>
          Back
        </Button>
        <Button
          variant="contained"
          color="primary"
          disabled={submitting}
          startIcon={submitting ? <CircularProgress size={16} /> : undefined}
          onClick={() => void createEntity()}
        >
          {submitting ? 'Creating Bruno entity…' : 'Create Bruno Entity'}
        </Button>
        <Button
          variant="outlined"
          color="primary"
          startIcon={<GetAppIcon />}
          disabled={submitting}
          onClick={() => downloadFile(CATALOG_FILENAME, yaml)}
        >
          Download
        </Button>
      </Box>
    </>
  );
};

export default CreateRuntimeEntityFlow;
