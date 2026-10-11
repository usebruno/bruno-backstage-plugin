import { useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  CardHeader,
  CircularProgress,
  makeStyles,
  TextField,
  Typography,
} from '@material-ui/core';
import GetAppIcon from '@material-ui/icons/GetApp';
import { CodeSnippet } from '@backstage/core-components';
import { useApi } from '@backstage/frontend-plugin-api';
import { scmAuthApiRef } from '@backstage/integration-react';
import { CreatePullRequestResponse } from '@usebruno/backstage-plugin-bruno-common';
import { brunoApiRef } from '../../api/BrunoApi';
import { CollectionDetails } from '../../hooks/useCollectionDetails';
import useCatalogInfo from '../../hooks/useCatalogInfo';
import { downloadFile } from '../../lib/downloadFile';
import { errorMessage } from '../../lib/errorMessage';
import {
  descriptorPathForCollection,
  repoRootFromCollectionUrl,
} from '../../lib/scmUrl';

const DEFAULT_CATALOG_FILENAME = 'catalog-info.yaml';
const MAX_PR_TITLE_LENGTH = 255;

const useStyles = makeStyles(theme => ({
  section: {
    marginTop: theme.spacing(2),
  },
  preview: {
    maxHeight: 300,
    overflow: 'auto',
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

interface CreatePullRequestFlowProps {
  collectionUrl: string;
  collectionDetails: CollectionDetails;
  onBack: () => void;
  onCreated: (pullRequest: CreatePullRequestResponse) => void;
}

function validateFilename(filename: string): string | undefined {
  if (!filename.trim()) {
    return 'A file name is required.';
  }
  if (/[\\/]/.test(filename)) {
    return 'Use a file name, not a path.';
  }
  if (!/\.ya?ml$/.test(filename.trim())) {
    return 'The file name must end in .yaml or .yml.';
  }
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*\.ya?ml$/.test(filename.trim())) {
    return 'Start with a letter or digit, and use only letters, digits, ".", "_" or "-".';
  }
  return undefined;
}

function validatePrTitle(prTitle: string): string | undefined {
  if (!prTitle.trim()) {
    return 'A pull request title is required.';
  }
  if (prTitle.trim().length > MAX_PR_TITLE_LENGTH) {
    return `The title must be at most ${MAX_PR_TITLE_LENGTH} characters.`;
  }
  return undefined;
}

const CreatePullRequestFlow: React.FC<CreatePullRequestFlowProps> = ({
  collectionUrl,
  collectionDetails,
  onBack,
  onCreated,
}) => {
  const classes = useStyles();
  const brunoApi = useApi(brunoApiRef);
  const scmAuthApi = useApi(scmAuthApiRef);
  const { name, title } = collectionDetails;
  const repoUrl = repoRootFromCollectionUrl(collectionUrl).replace(/\/$/, '');

  const [filename, setFilename] = useState(DEFAULT_CATALOG_FILENAME);
  const [prTitle, setPrTitle] = useState(
    `Add ${DEFAULT_CATALOG_FILENAME} for Bruno collection ${name}`,
  );
  const [prBody, setPrBody] = useState(
    'This pull request adds a **Backstage entity metadata file** for a ' +
      'Bruno collection, so that the collection appears in the software ' +
      'catalog.\n\nOpened from Backstage via the "Add Bruno Collection" flow.',
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { ownerRef, partOfRefs, yaml } = useCatalogInfo(collectionDetails);
  const filenameError = validateFilename(filename);
  const prTitleError = validatePrTitle(prTitle);

  const createPullRequest = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const { token } = await scmAuthApi.getCredentials({
        url: repoUrl,
        additionalScope: { repoWrite: true },
      });
      const pullRequest = await brunoApi.createPullRequest({
        collectionUrl,
        token,
        name,
        title,
        owner: ownerRef,
        partOf: partOfRefs,
        filename: filename.trim(),
        pullRequest: { title: prTitle.trim(), description: prBody },
      });
      onCreated(pullRequest);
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
          This is the catalog descriptor for <code>{name}</code>. Open a pull
          request to add it to the collection's folder, or download it and
          commit it yourself.
        </Typography>
      </Box>

      <Box className={classes.section}>
        <Card variant="outlined">
          <CardHeader
            titleTypographyProps={{ variant: 'subtitle2' }}
            title={
              <code>{`${repoUrl}/${descriptorPathForCollection(
                collectionUrl,
                filename.trim(),
              )}`}</code>
            }
          />
          <CardContent className={classes.preview}>
            <CodeSnippet text={yaml} language="yaml" />
          </CardContent>
        </Card>
      </Box>

      <Box className={classes.section}>
        <TextField
          id="bruno-catalog-filename"
          variant="outlined"
          size="small"
          label="File name"
          value={filename}
          error={Boolean(filenameError)}
          helperText={filenameError}
          disabled={submitting}
          onChange={event => setFilename(event.target.value)}
        />
      </Box>

      <Box className={classes.section}>
        <TextField
          id="bruno-pr-title"
          fullWidth
          required
          variant="outlined"
          label="Pull request title"
          value={prTitle}
          error={Boolean(prTitleError)}
          helperText={prTitleError}
          disabled={submitting}
          onChange={event => setPrTitle(event.target.value)}
        />
      </Box>
      <Box className={classes.section}>
        <TextField
          id="bruno-pr-body"
          fullWidth
          multiline
          minRows={3}
          variant="outlined"
          label="Pull request body"
          value={prBody}
          disabled={submitting}
          onChange={event => setPrBody(event.target.value)}
        />
      </Box>

      {error && (
        <Typography variant="body2" color="error" className={classes.section}>
          Could not open the pull request: {error}
        </Typography>
      )}

      <Box className={classes.actions}>
        <Button disabled={submitting} onClick={onBack}>
          Back
        </Button>
        <Button
          variant="outlined"
          color="primary"
          startIcon={<GetAppIcon />}
          disabled={submitting || Boolean(filenameError)}
          onClick={() => downloadFile(filename.trim(), yaml)}
        >
          Download
        </Button>
        <Button
          variant="contained"
          color="primary"
          disabled={
            submitting || Boolean(prTitleError || Boolean(filenameError))
          }
          startIcon={submitting ? <CircularProgress size={16} /> : undefined}
          onClick={() => void createPullRequest()}
        >
          {submitting ? 'Opening pull request…' : 'Create pull request'}
        </Button>
      </Box>
    </>
  );
};

export default CreatePullRequestFlow;
