import {
  Box,
  Button,
  makeStyles,
  TextField,
  Typography,
} from '@material-ui/core';

import { useState } from 'react';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
import useCollectionProbe from '../../hooks/useCollectionProbe';
import { Probe } from '../../api/types';
import ProbeVerdict from './ProbeVerdict';
import { CollectionManifest } from '@usebruno/backstage-plugin-bruno-common';
import ProbeAdornment from './ProbeAdornment';
import DetailsTable from './DetailsTable';
import { brunoTranslationRef } from '../../translation';

function isProbeError(probe: Probe) {
  return (
    probe.status === 'invalid' ||
    probe.status === 'no-manifest' ||
    probe.status === 'unreadable'
  );
}

const useStyles = makeStyles(theme => ({
  field: {
    marginTop: theme.spacing(2),
  },
  found: {
    color: theme.palette.success.main,
  },
  actions: {
    display: 'flex',
    marginTop: theme.spacing(3),
    '& > * + *': {
      marginLeft: theme.spacing(1),
    },
  },
}));

interface CollectionUrlInputProps {
  collectionUrl: string | null;
  setCollectionUrl: (url: string) => void;
  setCollectionManifest: (manifest: CollectionManifest) => void;
  onNext: () => void;
}

const CollectionUrlInput: React.FC<CollectionUrlInputProps> = ({
  collectionUrl,
  setCollectionUrl,
  setCollectionManifest,
  onNext,
}) => {
  const classes = useStyles();
  const { t } = useTranslationRef(brunoTranslationRef);
  const [url, setUrl] = useState(collectionUrl);
  const [probingUrl, setProbingUrl] = useState<string | null>(null);

  const { initiateUrlProbe, probe, reset } = useCollectionProbe();

  const handleAnalyze = () => {
    if (!url) {
      return;
    }
    setProbingUrl(url);
    initiateUrlProbe(url);
  };

  const handleUrlChange = (value: string) => {
    setUrl(value);
    if (probingUrl !== null) {
      setProbingUrl(null);
      reset();
    }
  };

  const handleNext = () => {
    if (probe.status === 'found' && probingUrl !== null) {
      setCollectionUrl(probingUrl);
      setCollectionManifest(probe.manifest);
      onNext();
    }
  };

  return (
    <>
      <Typography variant="body2">
        {t('addCollectionPage.urlInput.description', {
          brunoJson: <code>bruno.json</code>,
          openCollection: <code>opencollection.yml</code>,
        })}
      </Typography>
      <Box className={classes.field}>
        <TextField
          data-testid="bruno-add-url-input"
          fullWidth
          variant="outlined"
          label={t('addCollectionPage.urlInput.label')}
          placeholder="https://github.com/owner/repo/tree/main/collection"
          value={url}
          error={isProbeError(probe)}
          onChange={event => handleUrlChange(event.target.value)}
          InputProps={{
            endAdornment: <ProbeAdornment probe={probe} />,
          }}
        />
        <ProbeVerdict probe={probe} />
      </Box>
      {probe.status === 'found' && (
        <Box className={classes.field} data-testid="bruno-add-manifest-details">
          <DetailsTable
            rows={{
              [t('addCollectionPage.urlInput.manifest.name')]:
                probe.manifest.name ??
                t('addCollectionPage.urlInput.manifest.unnamed'),
              [t('addCollectionPage.urlInput.manifest.format')]:
                probe.manifest.format === 'opencollection'
                  ? t(
                      'addCollectionPage.urlInput.manifest.openCollectionFormat',
                    )
                  : t('addCollectionPage.urlInput.manifest.brunoFormat'),
              [t('addCollectionPage.urlInput.manifest.manifest')]:
                probe.manifest.manifestPath,
              ...(probe.manifest.version && {
                [t('addCollectionPage.urlInput.manifest.version')]:
                  probe.manifest.version,
              }),
              ...(probe.manifest.description && {
                [t('addCollectionPage.urlInput.manifest.description')]:
                  probe.manifest.description,
              }),
            }}
          />
        </Box>
      )}
      <Box className={classes.actions}>
        <Button
          data-testid="bruno-add-url-analyze"
          variant={probe.status === 'found' ? 'outlined' : 'contained'}
          disabled={probe.status === 'probing'}
          color="primary"
          onClick={handleAnalyze}
        >
          {t('addCollectionPage.urlInput.analyze')}
        </Button>
        <Button
          data-testid="bruno-add-url-next"
          variant={probe.status === 'found' ? 'contained' : 'outlined'}
          disabled={probe.status !== 'found'}
          color="primary"
          onClick={handleNext}
        >
          {t('addCollectionPage.urlInput.next')}
        </Button>
      </Box>
    </>
  );
};

export default CollectionUrlInput;
