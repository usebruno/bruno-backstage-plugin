import { Box, Button, makeStyles, Typography } from '@material-ui/core';
import { Link, LinkButton } from '@backstage/core-components';
import { useRouteRef, useTranslationRef } from '@backstage/frontend-plugin-api';
import { EntityRefLink } from '@backstage/plugin-catalog-react';
import { AddCollectionResponse } from '@usebruno/backstage-plugin-bruno-common';
import { PullRequestOutcome } from './CreatePullRequestFlow';
import { brunoDashbaordRouteRef } from '../../routes';
import { brunoTranslationRef } from '../../translation';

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
  const { t } = useTranslationRef(brunoTranslationRef);
  const { location, locationError } = pullRequest;

  const locationMessage = (): string => {
    if (pullRequest.locationRegistered) {
      return t('addCollectionPage.review.locationWatched', { location });
    }
    if (locationError) {
      return t('addCollectionPage.review.locationFailedWithError', {
        location,
        error: locationError,
      });
    }
    return t('addCollectionPage.review.locationFailed', { location });
  };

  return (
    <>
      <Box className={classes.section}>
        <Typography variant="body2">
          {t('addCollectionPage.review.pullRequestOpened', {
            link: <Link to={pullRequest.link}>{pullRequest.link}</Link>,
          })}
        </Typography>
      </Box>
      <Box className={classes.section}>
        <Typography
          variant="body2"
          color={pullRequest.locationRegistered ? 'textSecondary' : 'error'}
        >
          {locationMessage()}
        </Typography>
      </Box>
    </>
  );
};

const EntitySummary: React.FC<{ entity: AddCollectionResponse }> = ({
  entity,
}) => {
  const classes = useStyles();
  const { t } = useTranslationRef(brunoTranslationRef);

  return (
    <>
      <Box className={classes.section}>
        <Typography variant="body2">
          {t('addCollectionPage.review.entityCreated', {
            entity: (
              <EntityRefLink
                entityRef={entity.entityRef}
                title={entity.title}
              />
            ),
          })}
        </Typography>
      </Box>
      <Box className={classes.section}>
        <Typography variant="body2" color="textSecondary">
          {t('addCollectionPage.review.entityAppearsSoon')}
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
  const { t } = useTranslationRef(brunoTranslationRef);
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
          {t('addCollectionPage.review.startOver')}
        </Button>
        <LinkButton
          variant="contained"
          color="primary"
          to={dashboardLink?.() ?? '/'}
        >
          {t('addCollectionPage.review.goToDashboard')}
        </LinkButton>
      </Box>
    </>
  );
};

export default CreationReview;
