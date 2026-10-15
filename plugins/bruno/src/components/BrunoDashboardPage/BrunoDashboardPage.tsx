import { Content, CreateButton, TableColumn } from '@backstage/core-components';
import { useRouteRef } from '@backstage/frontend-plugin-api';
import { Header } from '@backstage/ui';
import { CatalogTable, CatalogTableRow } from '@backstage/plugin-catalog';
import {
  CatalogFilterLayout,
  EntityKindPicker,
  EntityListProvider,
  EntityOwnerPicker,
  EntityTagPicker,
  UserListPicker,
  useEntityList,
} from '@backstage/plugin-catalog-react';
import { version } from '../../lib/brunoEntity';
import { addBrunoEntityRouteRef } from '../../routes';

const columns: TableColumn<CatalogTableRow>[] = [
  CatalogTable.columns.createTitleColumn({ hidden: true }),
  CatalogTable.columns.createNameColumn({ defaultKind: 'bruno' }),
  CatalogTable.columns.createOwnerColumn(),
  {
    ...CatalogTable.columns.createSpecTypeColumn(),
    width: '12%',
  },
  {
    title: 'Version',
    render: ({ entity }) => version(entity),
  },
  CatalogTable.columns.createMetadataDescriptionColumn(),
];

const BrunoCollectionsTable: React.FC = () => {
  const { filters, totalItems, totalItemsLoading, loading } = useEntityList();
  const filter = filters.user?.value ?? 'all';
  const preamble = filter.charAt(0).toUpperCase() + filter.slice(1);
  const count =
    !loading && !totalItemsLoading && typeof totalItems === 'number'
      ? ` (${totalItems})`
      : '';

  return (
    <CatalogTable
      title={`${preamble} Bruno Collections${count}`}
      columns={columns}
    />
  );
};

const BrunoDashboardPage: React.FC = () => {
  const addBrunoEntityPage = useRouteRef(addBrunoEntityRouteRef);

  return (
    <>
      <Header
        title="My Company Collection Explorer"
        customActions={
          <CreateButton
            title="Add Bruno Collection"
            to={addBrunoEntityPage?.()}
          />
        }
      />
      <Content>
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
      </Content>
    </>
  );
};

export default BrunoDashboardPage;
