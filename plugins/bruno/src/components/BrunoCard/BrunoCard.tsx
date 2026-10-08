import { RELATION_HAS_PART } from '@backstage/catalog-model';
import { EntityRefLink } from '@backstage/plugin-catalog-react';
import {
  EntityColumnConfig,
  EntityRelationCard,
  entityDataTableColumns,
} from '@backstage/plugin-catalog-react/alpha';
import { Cell, CellText } from '@backstage/ui';
import { BrunoEntity } from '@usebruno/backstage-plugin-bruno-common';
import { version } from '../../lib/brunoEntity';
import { BRUNO_KIND } from '../../constants';
import CollectionActions from './CollectionActions';

const BrunoCard: React.FC = () => {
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
      header: undefined,
      isSortable: false,
    },
    {
      id: 'type',
      label: 'Type',
      cell: row => <CellText title={(row.spec?.type as string) ?? '--'} />,
    },
    {
      id: 'version',
      label: 'Version',
      cell: row => <CellText title={version(row)} />,
    },
    {
      id: 'description',
      label: 'Description',
      cell: row => <CellText title={row.metadata.description ?? '--'} />,
    },
    {
      id: 'actions',
      label: 'Actions',
      cell: row => (
        <Cell>
          <CollectionActions collection={row as unknown as BrunoEntity} />
        </Cell>
      ),
    },
  ];

  return (
    <EntityRelationCard
      title="Bruno Collections"
      relationType={RELATION_HAS_PART}
      entityKind={BRUNO_KIND}
      columnConfig={columns}
      emptyState={{
        message: 'No Bruno collection documents this API yet.',
      }}
    />
  );
};

export default BrunoCard;
