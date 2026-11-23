import { useState } from 'react';
import {
  Box,
  Button,
  CircularProgress,
  makeStyles,
  Typography,
} from '@material-ui/core';
import { useApi, useTranslationRef } from '@backstage/frontend-plugin-api';
import { AddCollectionResponse } from '@usebruno/backstage-plugin-bruno-common';
import { brunoApiRef } from '../../api/BrunoApi';
import { CollectionDetails } from '../../hooks/useCollectionDetails';
import useCatalogInfo from '../../hooks/useCatalogInfo';
import { errorMessage } from '../../lib/errorMessage';
import DetailsTable from './DetailsTable';
import { stringifyEntityRef } from '@backstage/catalog-model';
import { BRUNO_KIND } from '@usebruno/backstage-plugin-bruno-common';
import { brunoTranslationRef } from '../../translation';

const EMPTY_VALUE = '—';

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
}));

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
  const { t } = useTranslationRef(brunoTranslationRef);
  const brunoApi = useApi(brunoApiRef);
  const { name, title, partOf, owner } = collectionDetails;
  const { ownerRef, partOfRefs } = useCatalogInfo(collectionDetails);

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
      <Box>
        <Typography variant="body2">
          {t('addCollectionPage.runtimeFlow.description')}
        </Typography>
      </Box>
      <Box className={classes.section} data-testid="bruno-runtime-summary">
        <DetailsTable
          rows={{
            [t('addCollectionPage.summary.url')]: collectionUrl ?? EMPTY_VALUE,
            [t('addCollectionPage.summary.entity')]: stringifyEntityRef({
              kind: BRUNO_KIND,
              namespace: 'default',
              name,
            }),
            [t('addCollectionPage.summary.name')]: name,
            [t('addCollectionPage.summary.title')]: title,
            [t('addCollectionPage.summary.partOf')]:
              partOf.length > 0
                ? partOf.map(api => stringifyEntityRef(api))
                : EMPTY_VALUE,
            [t('addCollectionPage.summary.owner')]: owner
              ? stringifyEntityRef(owner)
              : EMPTY_VALUE,
          }}
        />
      </Box>
      {error && (
        <Typography
          variant="body2"
          color="error"
          className={classes.section}
          data-testid="bruno-runtime-error"
        >
          {t('addCollectionPage.runtimeFlow.error', { error })}
        </Typography>
      )}

      <Box className={classes.actions}>
        <Button
          data-testid="bruno-runtime-back"
          disabled={submitting}
          onClick={onBack}
        >
          {t('addCollectionPage.runtimeFlow.back')}
        </Button>
        <Button
          data-testid="bruno-runtime-submit"
          variant="contained"
          color="primary"
          disabled={submitting}
          startIcon={submitting ? <CircularProgress size={16} /> : undefined}
          onClick={() => void createEntity()}
        >
          {submitting
            ? t('addCollectionPage.runtimeFlow.submitting')
            : t('addCollectionPage.runtimeFlow.submit')}
        </Button>
      </Box>
    </>
  );
};

export default CreateRuntimeEntityFlow;
