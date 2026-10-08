import { RELATION_PART_OF } from '@backstage/catalog-model';
import { EntityRefLink } from '@backstage/plugin-catalog-react';
import {
  EntityColumnConfig,
  entityDataTableColumns,
  EntityRelationCard,
} from '@backstage/plugin-catalog-react/alpha';
import { Cell, CellText } from '@backstage/ui';

const RelatedApisCard: React.FC = () => {
  const columns: EntityColumnConfig[] = [
    {
      id: 'name',
      label: 'Name',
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
      label: 'Type',
      cell: row => <CellText title={(row.spec?.type as string) ?? '--'} />,
    },
    {
      ...entityDataTableColumns.createSpecLifecycleColumn(),
    },
    {
      id: 'description',
      label: 'Description',
      cell: row => <CellText title={row.metadata.description ?? '--'} />,
    },
  ];

  return (
    <EntityRelationCard
      title="Bruno Collections"
      relationType={RELATION_PART_OF}
      entityKind="API"
      columnConfig={columns}
      emptyState={{
        message: 'No Bruno collection documents this API yet.',
      }}
    />
  );
};

export default RelatedApisCard;
