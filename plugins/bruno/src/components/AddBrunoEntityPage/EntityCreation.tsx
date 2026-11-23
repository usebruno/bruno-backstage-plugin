import { INGESTION_FLOW } from '../../constants';
import { AddCollectionResponse } from '@usebruno/backstage-plugin-bruno-common';
import { CollectionDetails } from '../../hooks/useCollectionDetails';
import CreatePullRequestFlow, {
  PullRequestOutcome,
} from './CreatePullRequestFlow';
import CreateRuntimeEntityFlow from './CreateRuntimeEntityFlow';

interface EntityCreationProps {
  collectionUrl: string;
  collectionDetails: CollectionDetails;
  ingestionFlow: INGESTION_FLOW;
  onBack: () => void;
  onPullRequestCreated: (pullRequest: PullRequestOutcome) => void;
  onEntityCreated: (entity: AddCollectionResponse) => void;
}

const EntityCreation: React.FC<EntityCreationProps> = ({
  collectionUrl,
  collectionDetails,
  ingestionFlow,
  onBack,
  onPullRequestCreated,
  onEntityCreated,
}) => {
  return ingestionFlow === 'PULL_REQUEST_CREATION' ? (
    <CreatePullRequestFlow
      collectionDetails={collectionDetails}
      collectionUrl={collectionUrl}
      onBack={onBack}
      onCreated={onPullRequestCreated}
    />
  ) : (
    <CreateRuntimeEntityFlow
      collectionDetails={collectionDetails}
      collectionUrl={collectionUrl}
      onBack={onBack}
      onCreated={onEntityCreated}
    />
  );
};

export default EntityCreation;
