import { StructuredMetadataTable } from '@backstage/core-components';
import { Box, makeStyles } from '@material-ui/core';
import { stringifyEntityRef } from '@backstage/catalog-model';
import { BRUNO_KIND, INGESTION_FLOW } from '../../constants';
import { CreatePullRequestResponse } from '@usebruno/backstage-plugin-bruno-common';
import { CollectionDetails } from '../../hooks/useCollectionDetails';
import CreatePullRequestFlow from './CreatePullRequestFlow';

interface EntityCreationProps {
  collectionUrl: string | null;
  collectionDetails: CollectionDetails;
  ingestionFlow: INGESTION_FLOW;
  onBack: () => void;
  onPullRequestCreated: (pullRequest: CreatePullRequestResponse) => void;
}

const useStyles = makeStyles(theme => ({
  fields: {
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

const EMPTY_VALUE = '—';

const EntityCreation: React.FC<EntityCreationProps> = ({
  collectionUrl,
  collectionDetails,
  ingestionFlow,
  onBack,
  onPullRequestCreated,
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
        <h1>Add collection directly</h1>
      )}
    </>
  );
};

export default EntityCreation;
