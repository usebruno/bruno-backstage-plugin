import {
  Box,
  Button,
  makeStyles,
  TextField,
  Typography,
} from '@material-ui/core';

import { useState } from 'react';
import useCollectionProbe from '../../hooks/useCollectionProbe';
import { Probe } from '../../api/types';
import ProbeVerdict from './ProbeVerdict';
import { CollectionManifest } from '@usebruno/backstage-plugin-bruno-common';
import ProbeAdornment from './ProbeAdornment';
import DetailsTable from './DetailsTable';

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
        Paste the URL of the folder that holds the collection. Backstage reads
        it and looks for a <code>bruno.json</code> or{' '}
        <code>opencollection.yml</code>.
      </Typography>
      <Box className={classes.field}>
        <TextField
          fullWidth
          variant="outlined"
          label="Collection URL"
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
        <Box className={classes.field}>
          <DetailsTable
            rows={{
              Name: probe.manifest.name ?? '(unnamed)',
              Format:
                probe.manifest.format === 'opencollection'
                  ? 'OpenCollection (YAML)'
                  : 'Bruno (bruno.json)',
              Manifest: probe.manifest.manifestPath,
              ...(probe.manifest.version && {
                Version: probe.manifest.version,
              }),
              ...(probe.manifest.description && {
                Description: probe.manifest.description,
              }),
            }}
          />
        </Box>
      )}
      <Box className={classes.actions}>
        <Button
          variant={probe.status === 'found' ? 'outlined' : 'contained'}
          disabled={probe.status === 'probing'}
          color="primary"
          onClick={handleAnalyze}
        >
          Analyze
        </Button>
        <Button
          variant={probe.status === 'found' ? 'contained' : 'outlined'}
          disabled={probe.status !== 'found'}
          color="primary"
          onClick={handleNext}
        >
          Next
        </Button>
      </Box>
    </>
  );
};

export default CollectionUrlInput;
