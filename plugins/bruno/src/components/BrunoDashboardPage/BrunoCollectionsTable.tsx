import { useMemo } from 'react';
import { TableColumn } from '@backstage/core-components';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
import { CatalogTable, CatalogTableRow } from '@backstage/plugin-catalog';
import { useEntityList } from '@backstage/plugin-catalog-react';
import { version } from '../../lib/brunoEntity';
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

export default BrunoCollectionsTable;
