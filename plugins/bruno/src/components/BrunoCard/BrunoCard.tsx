import { RELATION_HAS_PART } from '@backstage/catalog-model';
import { EntityRefLink } from '@backstage/plugin-catalog-react';
import {
  EntityColumnConfig,
  EntityRelationCard,
  entityDataTableColumns,
} from '@backstage/plugin-catalog-react/alpha';
import { Cell, CellText } from '@backstage/ui';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
import { BrunoEntity } from '@usebruno/backstage-plugin-bruno-common';
import { version } from '../../lib/brunoEntity';
import { BRUNO_KIND } from '@usebruno/backstage-plugin-bruno-common';
import CollectionActions from './CollectionActions';
import { brunoTranslationRef } from '../../translation';

const BrunoCard: React.FC = () => {
  const { t } = useTranslationRef(brunoTranslationRef);
  const columns: EntityColumnConfig[] = [
    {
      id: 'name',
      label: t('brunoCard.columns.name'),
      isRowHeader: true,
      isSortable: true,
      cell: row => {
        return (
          <Cell>
            <EntityRefLink entityRef={row} defaultKind="bruno" />
          </Cell>
        );
      },
      sortValue: row => row.metadata.name,
    },
    {
      ...entityDataTableColumns.createOwnerColumn(),
      header: undefined,
      isSortable: false,
    },
    {
      id: 'version',
      label: t('brunoCard.columns.version'),
      cell: row => <CellText title={version(row)} />,
    },
    {
      id: 'description',
      label: t('brunoCard.columns.description'),
      cell: row => <CellText title={row.metadata.description ?? '--'} />,
    },
    {
      id: 'actions',
      label: t('brunoCard.columns.actions'),
      cell: row => (
        <Cell>
          <CollectionActions collection={row as unknown as BrunoEntity} />
        </Cell>
      ),
    },
  ];

  return (
    <EntityRelationCard
      title={t('brunoCard.title')}
      relationType={RELATION_HAS_PART}
      entityKind={BRUNO_KIND}
      columnConfig={columns}
      emptyState={{
        message: t('brunoCard.emptyState'),
      }}
    />
  );
};

export default BrunoCard;
