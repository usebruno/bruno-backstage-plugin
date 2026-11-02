import { useEntity } from '@backstage/plugin-catalog-react';
import { BrunoEntity } from '@usebruno/backstage-plugin-bruno-common';
import CollectionDocs from '../CollectionDocs';

const BrunoCollectionContent: React.FC = () => {
  const { entity } = useEntity<BrunoEntity>();
  return <CollectionDocs entity={entity} />;
};

export default BrunoCollectionContent;
