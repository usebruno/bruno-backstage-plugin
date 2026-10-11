import { StructuredMetadataTable } from '@backstage/core-components';
import { Box, makeStyles } from '@material-ui/core';
import { stringifyEntityRef } from '@backstage/catalog-model';
import { BRUNO_KIND, INGESTION_FLOW } from '../../constants';
import {
  AddCollectionResponse,
  CreatePullRequestResponse,
} from '@usebruno/backstage-plugin-bruno-common';
import { CollectionDetails } from '../../hooks/useCollectionDetails';
import CreatePullRequestFlow from './CreatePullRequestFlow';
import CreateRuntimeEntityFlow from './CreateRuntimeEntityFlow';

interface EntityCreationProps {
  collectionUrl: string | null;
  collectionDetails: CollectionDetails;
  ingestionFlow: INGESTION_FLOW;
  onBack: () => void;
  onPullRequestCreated: (pullRequest: CreatePullRequestResponse) => void;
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
  const { name, title, partOf, owner } = collectionDetails;

  return (
    <>
      <Box className={classes.fields}>
        <StructuredMetadataTable
          dense
          metadata={{
            URL: collectionUrl ?? EMPTY_VALUE,
            Entity: stringifyEntityRef({
              kind: BRUNO_KIND,
              namespace: 'default',
              name,
            }),
            Name: name,
            Title: title,
            'Part of':
              partOf.length > 0
                ? partOf.map(api => stringifyEntityRef(api))
                : EMPTY_VALUE,
            Owner: owner ? stringifyEntityRef(owner) : EMPTY_VALUE,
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
