import { useEntity } from '@backstage/plugin-catalog-react';
import { BrunoEntity } from '@usebruno/backstage-plugin-bruno-common';
import CollectionView from '../CollectionView';

const BrunoCollectionContent: React.FC = () => {
  const { entity } = useEntity<BrunoEntity>();
  return <CollectionView entity={entity} />;
};

export default BrunoCollectionContent;
