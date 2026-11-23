import { Box, Button, makeStyles, Typography } from '@material-ui/core';
import { Link, LinkButton } from '@backstage/core-components';
import { useRouteRef } from '@backstage/frontend-plugin-api';
import { EntityRefLink } from '@backstage/plugin-catalog-react';
import { AddCollectionResponse } from '@usebruno/backstage-plugin-bruno-common';
import { PullRequestOutcome } from './CreatePullRequestFlow';
import { brunoDashbaordRouteRef } from '../../routes';

export type CreationOutcome =
  | { kind: 'pullRequest'; pullRequest: PullRequestOutcome }
  | { kind: 'entity'; entity: AddCollectionResponse };

const useStyles = makeStyles(theme => ({
  section: {
    marginTop: theme.spacing(2),
  },
  actions: {
    display: 'flex',
    marginTop: theme.spacing(3),
    '& > * + *': {
      marginLeft: theme.spacing(1),
    },
  },
}));

const PullRequestSummary: React.FC<{
  pullRequest: PullRequestOutcome;
}> = ({ pullRequest }) => {
  const classes = useStyles();

  return (
    <>
      <Box className={classes.section}>
        <Typography variant="body2">
          Pull request opened:{' '}
          <Link to={pullRequest.link}>{pullRequest.link}</Link>
        </Typography>
      </Box>
      <Box className={classes.section}>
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
                pullRequest.location
              } as a catalog location once the pull request merges.`}
        </Typography>
      </Box>
    </>
  );
};

const EntitySummary: React.FC<{ entity: AddCollectionResponse }> = ({
  entity,
}) => {
  const classes = useStyles();

  return (
    <>
      <Box className={classes.section}>
        <Typography variant="body2">
          Bruno entity created:{' '}
          <EntityRefLink entityRef={entity.entityRef} title={entity.title} />
        </Typography>
      </Box>
      <Box className={classes.section}>
        <Typography variant="body2" color="textSecondary">
          {`It appears in the catalog within ${entity.refreshSeconds} seconds.`}
        </Typography>
      </Box>
    </>
  );
};

interface CreationReviewProps {
  outcome: CreationOutcome;
  onStartOver: () => void;
}

const CreationReview: React.FC<CreationReviewProps> = ({
  outcome,
  onStartOver,
}) => {
  const classes = useStyles();
  const dashboardLink = useRouteRef(brunoDashbaordRouteRef);

  return (
    <>
      {outcome.kind === 'pullRequest' ? (
        <PullRequestSummary pullRequest={outcome.pullRequest} />
      ) : (
        <EntitySummary entity={outcome.entity} />
      )}
      <Box className={classes.actions}>
        <Button variant="outlined" color="secondary" onClick={onStartOver}>
          Start over
        </Button>
        <LinkButton
          variant="contained"
          color="primary"
          to={dashboardLink?.() ?? '/'}
        >
          Go to Bruno Dashboard
        </LinkButton>
      </Box>
    </>
  );
};

export default CreationReview;
