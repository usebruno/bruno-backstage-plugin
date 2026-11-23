import { RELATION_PART_OF } from '@backstage/catalog-model';
import { EntityRefLink } from '@backstage/plugin-catalog-react';
import {
  EntityColumnConfig,
  entityDataTableColumns,
  EntityRelationCard,
} from '@backstage/plugin-catalog-react/alpha';
import { Cell, CellText } from '@backstage/ui';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
import { brunoTranslationRef } from '../../translation';

const RelatedApisCard: React.FC = () => {
  const { t } = useTranslationRef(brunoTranslationRef);
  const columns: EntityColumnConfig[] = [
    {
      id: 'name',
      label: t('relatedApisCard.columns.name'),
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
      isSortable: false,
    },
    {
      id: 'type',
      label: t('relatedApisCard.columns.type'),
      cell: row => <CellText title={(row.spec?.type as string) ?? '--'} />,
    },
    {
      ...entityDataTableColumns.createSpecLifecycleColumn(),
    },
    {
      id: 'description',
      label: t('relatedApisCard.columns.description'),
      cell: row => <CellText title={row.metadata.description ?? '--'} />,
    },
  ];

  return (
    <EntityRelationCard
      title={t('relatedApisCard.title')}
      relationType={RELATION_PART_OF}
      entityKind="API"
      columnConfig={columns}
      emptyState={{
        message: t('relatedApisCard.emptyState'),
      }}
    />
  );
};

export default RelatedApisCard;
