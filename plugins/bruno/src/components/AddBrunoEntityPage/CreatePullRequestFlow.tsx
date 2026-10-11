import { useMemo, useState } from 'react';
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
import { CodeSnippet, Link } from '@backstage/core-components';
import { stringifyEntityRef } from '@backstage/catalog-model';
import { ResponseError } from '@backstage/errors';
import { useApi } from '@backstage/frontend-plugin-api';
import { scmAuthApiRef } from '@backstage/integration-react';
import {
  buildBrunoEntity,
  CreatePullRequestResponse,
  toCatalogInfoYaml,
} from '@usebruno/backstage-plugin-bruno-common';
import { brunoApiRef } from '../../api/BrunoApi';
import { CollectionDetails } from '../../hooks/useCollectionDetails';
import {
  descriptorPathForCollection,
  repoRootFromCollectionUrl,
} from '../../lib/scmUrl';

const DEFAULT_CATALOG_FILENAME = 'catalog-info.yaml';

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
  download: {
    display: 'flex',
    alignItems: 'flex-start',
    '& > * + *': {
      marginLeft: theme.spacing(1),
    },
  },
}));

interface CreatePullRequestFlowProps {
  collectionUrl: string;
  collectionDetails: CollectionDetails;
  onBack: () => void;
}

function errorMessage(error: unknown): string {
  if (error instanceof ResponseError) {
    return error.body.error.message;
  }
  return error instanceof Error ? error.message : String(error);
}

function validateFilename(filename: string): string | undefined {
  if (!filename.trim()) {
    return 'A file name is required.';
  }
  if (/[\\/]/.test(filename)) {
    return 'Use a file name, not a path.';
  }
  if (!/\.ya?ml$/i.test(filename.trim())) {
    return 'The file name must end in .yaml or .yml.';
  }
  return undefined;
}

function downloadFile(filename: string, content: string): void {
  const url = URL.createObjectURL(
    new Blob([content], { type: 'application/yaml' }),
  );
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

const CreatePullRequestFlow: React.FC<CreatePullRequestFlowProps> = ({
  collectionUrl,
  collectionDetails,
  onBack,
}) => {
  const classes = useStyles();
  const brunoApi = useApi(brunoApiRef);
  const scmAuthApi = useApi(scmAuthApiRef);
  const { name, title, owner, partOf } = collectionDetails;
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
  const [pullRequest, setPullRequest] =
    useState<CreatePullRequestResponse | null>(null);

  const ownerRef = owner ? stringifyEntityRef(owner) : undefined;
  const partOfRefs = useMemo(
    () => partOf.map(entity => stringifyEntityRef(entity)),
    [partOf],
  );
  const yaml = useMemo(
    () =>
      toCatalogInfoYaml(
        buildBrunoEntity({ name, title, owner: ownerRef, partOf: partOfRefs }),
      ),
    [name, title, ownerRef, partOfRefs],
  );
  const filenameError = validateFilename(filename);

  const createPullRequest = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const { token } = await scmAuthApi.getCredentials({
        url: repoUrl,
        additionalScope: { repoWrite: true },
      });
      setPullRequest(
        await brunoApi.createPullRequest({
          collectionUrl,
          token,
          name,
          title,
          owner: ownerRef,
          partOf: partOfRefs,
          filename: filename.trim(),
          pullRequest: { title: prTitle.trim(), description: prBody },
        }),
      );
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

      <Box className={`${classes.section} ${classes.download}`}>
        <TextField
          id="bruno-catalog-filename"
          variant="outlined"
          size="small"
          label="File name"
          value={filename}
          error={!!filenameError}
          helperText={filenameError}
          disabled={submitting || !!pullRequest}
          onChange={event => setFilename(event.target.value)}
        />
        <Button
          variant="outlined"
          startIcon={<GetAppIcon />}
          disabled={!!filenameError}
          onClick={() => downloadFile(filename.trim(), yaml)}
        >
          Download
        </Button>
      </Box>

      {pullRequest ? (
        <Box className={classes.section}>
          <Typography variant="body2">
            Pull request opened:{' '}
            <Link to={pullRequest.link}>{pullRequest.link}</Link>
          </Typography>
          <Typography
            variant="body2"
            color={pullRequest.locationRegistered ? 'textSecondary' : 'error'}
          >
            {pullRequest.locationRegistered
              ? `Backstage is watching ${pullRequest.location}, so the collection is ingested once the pull request merges.`
              : `The catalog location could not be registered${
                  pullRequest.locationError
                    ? ` (${pullRequest.locationError})`
                    : ''
                }. Register ${
                  pullRequest.path
                } as a catalog location once the pull request merges.`}
          </Typography>
        </Box>
      ) : (
        <>
          <Box className={classes.section}>
            <TextField
              id="bruno-pr-title"
              fullWidth
              required
              variant="outlined"
              label="Pull request title"
              value={prTitle}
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
        </>
      )}

      {error && (
        <Typography variant="body2" color="error" className={classes.section}>
          Could not open the pull request: {error}
        </Typography>
      )}

      <Box className={classes.actions}>
        <Button disabled={submitting} onClick={onBack}>
          Back
        </Button>
        {!pullRequest && (
          <Button
            variant="contained"
            disabled={submitting || !prTitle.trim() || !!filenameError}
            startIcon={submitting ? <CircularProgress size={16} /> : undefined}
            onClick={() => void createPullRequest()}
          >
            {submitting ? 'Opening pull request…' : 'Create pull request'}
          </Button>
        )}
      </Box>
    </>
  );
};

export default CreatePullRequestFlow;
