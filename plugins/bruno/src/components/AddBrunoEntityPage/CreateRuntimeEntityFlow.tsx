import { useState } from 'react';
import {
  Box,
  Button,
  CircularProgress,
  makeStyles,
  Typography,
} from '@material-ui/core';
import GetAppIcon from '@material-ui/icons/GetApp';
import { useApi, useTranslationRef } from '@backstage/frontend-plugin-api';
import { AddCollectionResponse } from '@usebruno/backstage-plugin-bruno-common';
import { brunoApiRef } from '../../api/BrunoApi';
import { CollectionDetails } from '../../hooks/useCollectionDetails';
import useCatalogInfo from '../../hooks/useCatalogInfo';
import { downloadFile } from '../../lib/downloadFile';
import { errorMessage } from '../../lib/errorMessage';
import { brunoTranslationRef } from '../../translation';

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
  const { name, title } = collectionDetails;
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
      <Box className={classes.section}>
        <Typography variant="body2">
          {t('addCollectionPage.runtimeFlow.description')}
        </Typography>
      </Box>

      {error && (
        <Typography variant="body2" color="error" className={classes.section}>
          {t('addCollectionPage.runtimeFlow.error', { error })}
        </Typography>
      )}

      <Box className={classes.actions}>
        <Button disabled={submitting} onClick={onBack}>
          {t('addCollectionPage.runtimeFlow.back')}
        </Button>
        <Button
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
        <Button
          variant="outlined"
          color="primary"
          startIcon={<GetAppIcon />}
          disabled={submitting}
          onClick={() => downloadFile(CATALOG_FILENAME, yaml)}
        >
          {t('addCollectionPage.runtimeFlow.download')}
        </Button>
      </Box>
    </>
  );
};

export default CreateRuntimeEntityFlow;
