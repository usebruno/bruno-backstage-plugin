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
import { configApiRef, useApi } from '@backstage/frontend-plugin-api';
import { scmIntegrationsApiRef } from '@backstage/integration-react';
import { catalogImportApiRef } from '@backstage/plugin-catalog-import';
import { catalogApiRef } from '@backstage/plugin-catalog-react';
import { Alert } from '@backstage/ui';
import { CollectionDetails } from '../../hooks/useCollectionDetails';
import useCatalogInfo from '../../hooks/useCatalogInfo';
import { downloadFile } from '../../lib/downloadFile';
import { errorMessage } from '../../lib/errorMessage';
import {
  collectionPathFromUrl,
  repoRootFromCollectionUrl,
} from '../../lib/scmUrl';
import { scmProviderFromUrl } from '../../lib/scmProviders';

const DEFAULT_CATALOG_FILENAME = 'catalog-info.yaml';
const SUPPORTED_INTEGRATIONS = ['github', 'azure'];
const MAX_PR_TITLE_LENGTH = 255;

const useStyles = makeStyles(theme => ({
  section: {
    marginTop: theme.spacing(3),
  },
  fields: {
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

export interface PullRequestOutcome {
  link: string;
  location: string;
  locationRegistered: boolean;
  locationError?: string;
}

interface CreatePullRequestFlowProps {
  collectionUrl: string;
  collectionDetails: CollectionDetails;
  onBack: () => void;
  onCreated: (pullRequest: PullRequestOutcome) => void;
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
  const catalogImportApi = useApi(catalogImportApiRef);
  const catalogApi = useApi(catalogApiRef);
  const configApi = useApi(configApiRef);
  const scmIntegrationsApi = useApi(scmIntegrationsApiRef);
  const { name } = collectionDetails;
  const repoUrl = repoRootFromCollectionUrl(collectionUrl).replace(/\/$/, '');
  const filename =
    configApi.getOptionalString('catalog.import.entityFilename') ??
    DEFAULT_CATALOG_FILENAME;
  const integration = scmIntegrationsApi.byUrl(repoUrl);
  const pullRequestsSupported = SUPPORTED_INTEGRATIONS.includes(
    integration?.type ?? '',
  );
  const hostLabel =
    scmProviderFromUrl(collectionUrl)?.label ?? integration?.title;

  const [prTitle, setPrTitle] = useState(
    `Register "${name}" bruno collection in Backstage`,
  );
  const [prBody, setPrBody] = useState(
    `This pull request adds a \`${filename}\` file to register the Bruno ` +
      'collection in the Backstage Catalog.\n\nOnce merged, the collection ' +
      "will be available in the catalog.\n\nCreated via Backstage's " +
      '**Add Bruno Collection** flow.',
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { yaml } = useCatalogInfo(
    collectionDetails,
    collectionPathFromUrl(collectionUrl) ? collectionUrl : undefined,
  );
  const prTitleError = validatePrTitle(prTitle);

  const createPullRequest = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const { link, location } = await catalogImportApi.submitPullRequest({
        repositoryUrl: repoUrl,
        fileContent: yaml,
        title: prTitle.trim(),
        body: prBody,
      });
      let locationError: string | undefined;
      try {
        await catalogApi.addLocation({ type: 'url', target: location });
      } catch (e) {
        locationError = errorMessage(e);
      }
      onCreated({
        link,
        location,
        locationRegistered: !locationError,
        locationError,
      });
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
          Open a pull request to add the <code>catalog-info.yaml</code> to the
          root of the repository, or download it and commit it yourself.
        </Typography>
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
      <Box className={classes.fields}>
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

      <Box className={classes.fields}>
        <Card variant="outlined">
          <CardHeader
            titleTypographyProps={{ variant: 'subtitle2' }}
            title={<code>{`${repoUrl}/${filename}`}</code>}
          />
          <CardContent className={classes.preview}>
            <CodeSnippet text={yaml} language="yaml" />
          </CardContent>
        </Card>
      </Box>

      {!pullRequestsSupported && (
        <Alert
          className={classes.section}
          status="warning"
          icon
          title={`Pull requests are not supported for ${
            hostLabel ?? 'this repository host'
          }`}
          description="Download the descriptor and commit it to the repository yourself, then register it as a catalog location."
        />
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
        <Button
          variant="outlined"
          color="primary"
          startIcon={<GetAppIcon />}
          disabled={submitting}
          onClick={() => downloadFile(filename, yaml)}
        >
          Download
        </Button>
        <Button
          variant="contained"
          color="primary"
          disabled={
            submitting || Boolean(prTitleError) || !pullRequestsSupported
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
