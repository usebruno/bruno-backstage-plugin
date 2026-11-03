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
import {
  configApiRef,
  useApi,
  useTranslationRef,
} from '@backstage/frontend-plugin-api';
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
import {
  brunoTranslationRef,
  BrunoTranslationFunction,
} from '../../translation';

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

function validatePrTitle(
  prTitle: string,
  t: BrunoTranslationFunction,
): string | undefined {
  if (!prTitle.trim()) {
    return t('addCollectionPage.pullRequestFlow.titleRequired');
  }
  if (prTitle.trim().length > MAX_PR_TITLE_LENGTH) {
    return t('addCollectionPage.pullRequestFlow.titleTooLong', {
      max: String(MAX_PR_TITLE_LENGTH),
    });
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
  const { t } = useTranslationRef(brunoTranslationRef);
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

  const [prTitle, setPrTitle] = useState<string>(() =>
    t('addCollectionPage.pullRequestFlow.defaultTitle', { name }),
  );
  const [prBody, setPrBody] = useState<string>(() =>
    t('addCollectionPage.pullRequestFlow.defaultBody', { filename }),
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { yaml } = useCatalogInfo(
    collectionDetails,
    collectionPathFromUrl(collectionUrl) ? collectionUrl : undefined,
  );
  const prTitleError = validatePrTitle(prTitle, t);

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
          {t('addCollectionPage.pullRequestFlow.description', {
            catalogInfo: <code>catalog-info.yaml</code>,
          })}
        </Typography>
      </Box>
      <Box className={classes.section}>
        <TextField
          id="bruno-pr-title"
          data-testid="bruno-pr-title"
          fullWidth
          required
          variant="outlined"
          label={t('addCollectionPage.pullRequestFlow.titleLabel')}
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
          data-testid="bruno-pr-body"
          fullWidth
          multiline
          minRows={3}
          variant="outlined"
          label={t('addCollectionPage.pullRequestFlow.bodyLabel')}
          value={prBody}
          disabled={submitting}
          onChange={event => setPrBody(event.target.value)}
        />
      </Box>

      <Box className={classes.fields}>
        <Card variant="outlined" data-testid="bruno-pr-preview">
          <CardHeader
            titleTypographyProps={{ variant: 'subtitle2' }}
            title={<code>{`${repoUrl}/${filename}`}</code>}
          />
          <CardContent className={classes.preview} data-testid="bruno-pr-yaml">
            <CodeSnippet text={yaml} language="yaml" />
          </CardContent>
        </Card>
      </Box>

      {!pullRequestsSupported && (
        <Alert
          className={classes.section}
          status="warning"
          icon
          title={t('addCollectionPage.pullRequestFlow.unsupportedTitle', {
            host:
              hostLabel ??
              t('addCollectionPage.pullRequestFlow.unsupportedFallbackHost'),
          })}
          description={t(
            'addCollectionPage.pullRequestFlow.unsupportedDescription',
          )}
        />
      )}

      {error && (
        <Typography
          variant="body2"
          color="error"
          className={classes.section}
          data-testid="bruno-pr-error"
        >
          {t('addCollectionPage.pullRequestFlow.error', { error })}
        </Typography>
      )}

      <Box className={classes.actions}>
        <Button
          data-testid="bruno-pr-back"
          disabled={submitting}
          onClick={onBack}
        >
          {t('addCollectionPage.pullRequestFlow.back')}
        </Button>
        <Button
          data-testid="bruno-pr-download"
          variant="outlined"
          color="primary"
          startIcon={<GetAppIcon />}
          disabled={submitting}
          onClick={() => downloadFile(filename, yaml)}
        >
          {t('addCollectionPage.pullRequestFlow.download')}
        </Button>
        <Button
          data-testid="bruno-pr-submit"
          variant="contained"
          color="primary"
          disabled={
            submitting || Boolean(prTitleError) || !pullRequestsSupported
          }
          startIcon={submitting ? <CircularProgress size={16} /> : undefined}
          onClick={() => void createPullRequest()}
        >
          {submitting
            ? t('addCollectionPage.pullRequestFlow.submitting')
            : t('addCollectionPage.pullRequestFlow.submit')}
        </Button>
      </Box>
    </>
  );
};

export default CreatePullRequestFlow;
