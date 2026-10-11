import { Box, Button, makeStyles, Typography } from '@material-ui/core';
import { Link, LinkButton } from '@backstage/core-components';
import { useRouteRef } from '@backstage/frontend-plugin-api';
import { CreatePullRequestResponse } from '@usebruno/backstage-plugin-bruno-common';
import { brunoDashbaordRouteRef } from '../../routes';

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

interface PullRequestCreatedProps {
  pullRequest: CreatePullRequestResponse;
  onStartOver: () => void;
}

const PullRequestCreated: React.FC<PullRequestCreatedProps> = ({
  pullRequest,
  onStartOver,
}) => {
  const classes = useStyles();
  const dashboardLink = useRouteRef(brunoDashbaordRouteRef);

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
                pullRequest.path
              } as a catalog location once the pull request merges.`}
        </Typography>
      </Box>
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

export default PullRequestCreated;
