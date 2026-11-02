import { useMemo } from 'react';
import { Content, CreateButton, TableColumn } from '@backstage/core-components';
import { useRouteRef } from '@backstage/core-plugin-api';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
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
import {
  brunoTranslationRef,
  BrunoTranslationFunction,
} from '../../translation';

const createColumns = (
  t: BrunoTranslationFunction,
): TableColumn<CatalogTableRow>[] => [
  CatalogTable.columns.createTitleColumn({ hidden: true }),
  CatalogTable.columns.createNameColumn({ defaultKind: 'bruno' }),
  CatalogTable.columns.createOwnerColumn(),
  {
    ...CatalogTable.columns.createSpecTypeColumn(),
    width: '12%',
  },
  {
    title: t('dashboardPage.table.versionColumn'),
    render: ({ entity }) => version(entity),
  },
  CatalogTable.columns.createMetadataDescriptionColumn(),
];

const BrunoCollectionsTable: React.FC = () => {
  const { t } = useTranslationRef(brunoTranslationRef);
  const columns = useMemo(() => createColumns(t), [t]);
  const { filters, totalItems, totalItemsLoading, loading } = useEntityList();
  const filter = filters.user?.value ?? 'all';
  const title =
    !loading && !totalItemsLoading && typeof totalItems === 'number'
      ? t(`dashboardPage.table.title.${filter}`, { count: totalItems })
      : t(`dashboardPage.table.titleWithoutCount.${filter}`);

  return <CatalogTable title={title} columns={columns} />;
};

const BrunoDashboardPage: React.FC = () => {
  const { t } = useTranslationRef(brunoTranslationRef);
  const addBrunoEntityPage = useRouteRef(addBrunoEntityRouteRef);

  return (
    <>
      <Header
        title={t('dashboardPage.title')}
        customActions={
          <CreateButton
            title={t('dashboardPage.createButtonTitle')}
            to={addBrunoEntityPage()}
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
