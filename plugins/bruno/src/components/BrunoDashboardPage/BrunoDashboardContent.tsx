import {
  CatalogFilterLayout,
  EntityKindPicker,
  EntityListProvider,
  EntityOwnerPicker,
  EntityTagPicker,
  UserListPicker,
} from '@backstage/plugin-catalog-react';
import BrunoCollectionsTable from './BrunoCollectionsTable';

const BrunoDashboardContent: React.FC = () => (
  <EntityListProvider>
    <CatalogFilterLayout>
      <CatalogFilterLayout.Filters>
        <EntityKindPicker initialFilter="bruno" hidden />
        <UserListPicker initialFilter="all" />
        <EntityOwnerPicker />
        <EntityTagPicker />
      </CatalogFilterLayout.Filters>
      <CatalogFilterLayout.Content>
        <BrunoCollectionsTable />
      </CatalogFilterLayout.Content>
    </CatalogFilterLayout>
  </EntityListProvider>
);

export default BrunoDashboardContent;
