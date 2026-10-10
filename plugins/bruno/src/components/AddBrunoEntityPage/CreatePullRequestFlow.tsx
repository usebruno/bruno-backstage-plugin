import {
  Box,
  Button,
  Card,
  CardContent,
  CardHeader,
  makeStyles,
  TextField,
  Typography,
} from '@material-ui/core';
import { CollectionDetails } from '../../hooks/useCollectionDetails';
import {
  descriptorPathForCollection,
  repoRootFromCollectionUrl,
} from '../../lib/scmUrl';
import { CodeSnippet } from '@backstage/core-components';
import {
  buildBrunoEntity,
  toCatalogInfoYaml,
} from '../../lib/generateCatalogInfo';
import { useState } from 'react';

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
    marginTop: theme.spacing(3),
    '& > * + *': {
      marginLeft: theme.spacing(1),
    },
  },
  limits: {
    margin: 0,
    paddingLeft: theme.spacing(2.5),
    '& > li': {
      marginBottom: theme.spacing(0.5),
    },
  },
}));

interface CreatePullRequestFlowProps {
  collectionUrl: string;
  collectionDetails: CollectionDetails;
  onBack: () => void;
}

const CreatePullRequestFlow: React.FC<CreatePullRequestFlowProps> = ({
  collectionUrl,
  collectionDetails,
  onBack,
}) => {
  const classes = useStyles();
  const { name, title, partOf, owner } = collectionDetails;
  const catalogFilename = 'catalog-info.yaml';
  const [prTitle, setPrTitle] = useState(
    `Add ${catalogFilename} for Bruno collection ${name}`,
  );
  const [prBody, setPrBody] = useState(
    'This pull request adds a **Backstage entity metadata file** for a ' +
      'Bruno collection, so that the collection appears in the software ' +
      'catalog.\n\nOpened from Backstage via "Add Bruno Collection" flow.',
  );
  const [submittingPr, setSubmittingPr] = useState(false);
  const [prCreationError, setPrCreationError] = useState<Error | null>(null);
  const repoUrl = repoRootFromCollectionUrl(collectionUrl);
  const descriptorPath = descriptorPathForCollection(
    collectionUrl,
    catalogFilename,
  );
  const pullRequestPath = `${repoUrl.replace(/\/$/, '')}/${descriptorPath}`;
  const yaml = toCatalogInfoYaml(
    buildBrunoEntity({ name, title, partOf, owner }),
  );

  return (
    <>
      <Box className={classes.section}>
        <Typography variant="body2">
          This is the <code>catalog-info.yaml</code> for <code>{name}</code>.
          Open a pull request below and Backstage registers the file for you,
          ingesting the collection once it merges.
        </Typography>
      </Box>
      {/* <Typography
        variant="body2"
        color="textSecondary"
        className={classes.section}
      >
        Nothing has been registered yet. Closing this window without downloading
        the file or opening a pull request discards it.
      </Typography> */}

      <Box className={classes.section}>
        <Card variant="outlined">
          <CardHeader
            titleTypographyProps={{ variant: 'subtitle2' }}
            title={<code>{pullRequestPath}</code>}
          />
          <CardContent className={classes.preview}>
            <CodeSnippet text={yaml} language="yaml" />
          </CardContent>
        </Card>
      </Box>

      {/* limits component to be added here */}

      <Box className={classes.section}>
        <TextField
          fullWidth
          variant="outlined"
          label="Pull request title"
          value={prTitle}
          disabled={submittingPr}
          onChange={event => setPrTitle(event.target.value)}
        />
      </Box>
      <Box className={classes.section}>
        <TextField
          fullWidth
          multiline
          minRows={3}
          variant="outlined"
          label="Pull request body"
          value={prBody}
          disabled={submittingPr}
          onChange={event => setPrBody(event.target.value)}
        />
      </Box>

      {prCreationError && (
        <Typography variant="body2" color="error" className={classes.section}>
          {prCreationError.message}
        </Typography>
      )}

      <Box className={classes.actions}>
        <Button disabled={submittingPr} onClick={onBack}>
          Back
        </Button>
        <Button variant="contained" disabled={submittingPr || !prTitle.trim()}>
          Create pull request
        </Button>
      </Box>
    </>
  );
};

export default CreatePullRequestFlow;
