import { StructuredMetadataTable } from '@backstage/core-components';
import { Box, makeStyles } from '@material-ui/core';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
import { stringifyEntityRef } from '@backstage/catalog-model';
import { BRUNO_KIND, INGESTION_FLOW } from '../../constants';
import { AddCollectionResponse } from '@usebruno/backstage-plugin-bruno-common';
import { CollectionDetails } from '../../hooks/useCollectionDetails';
import CreatePullRequestFlow, {
  PullRequestOutcome,
} from './CreatePullRequestFlow';
import CreateRuntimeEntityFlow from './CreateRuntimeEntityFlow';
import { brunoTranslationRef } from '../../translation';

interface EntityCreationProps {
  collectionUrl: string | null;
  collectionDetails: CollectionDetails;
  ingestionFlow: INGESTION_FLOW;
  onBack: () => void;
  onPullRequestCreated: (pullRequest: PullRequestOutcome) => void;
  onEntityCreated: (entity: AddCollectionResponse) => void;
}

const useStyles = makeStyles(theme => ({
  fields: {
    marginTop: theme.spacing(2),
  },
}));

const EMPTY_VALUE = '—';

const EntityCreation: React.FC<EntityCreationProps> = ({
  collectionUrl,
  collectionDetails,
  ingestionFlow,
  onBack,
  onPullRequestCreated,
  onEntityCreated,
}) => {
  const classes = useStyles();
  const { t } = useTranslationRef(brunoTranslationRef);
  const { name, title, partOf, owner } = collectionDetails;

  return (
    <>
      <Box className={classes.fields}>
        <StructuredMetadataTable
          dense
          metadata={{
            [t('addCollectionPage.summary.url')]: collectionUrl ?? EMPTY_VALUE,
            [t('addCollectionPage.summary.entity')]: stringifyEntityRef({
              kind: BRUNO_KIND,
              namespace: 'default',
              name,
            }),
            [t('addCollectionPage.summary.name')]: name,
            [t('addCollectionPage.summary.title')]: title,
            [t('addCollectionPage.summary.partOf')]:
              partOf.length > 0
                ? partOf.map(api => stringifyEntityRef(api))
                : EMPTY_VALUE,
            [t('addCollectionPage.summary.owner')]: owner
              ? stringifyEntityRef(owner)
              : EMPTY_VALUE,
          }}
        />
      </Box>
      {ingestionFlow === 'PULL_REQUEST_CREATION' ? (
        <CreatePullRequestFlow
          collectionDetails={collectionDetails}
          collectionUrl={collectionUrl as string}
          onBack={onBack}
          onCreated={onPullRequestCreated}
        />
      ) : (
        <CreateRuntimeEntityFlow
          collectionDetails={collectionDetails}
          collectionUrl={collectionUrl as string}
          onBack={onBack}
          onCreated={onEntityCreated}
        />
      )}
    </>
  );
};

export default EntityCreation;
