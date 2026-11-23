import { RELATION_HAS_PART } from '@backstage/catalog-model';
import {
  EntityColumnConfig,
  EntityRelationCard,
  entityDataTableColumns,
} from '@backstage/plugin-catalog-react/alpha';
import { Cell, CellText } from '@backstage/ui';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
import {
  BRUNO_KIND,
  BrunoEntity,
} from '@usebruno/backstage-plugin-bruno-common';
import { version } from '../../lib/brunoEntity';
import CollectionActions from './CollectionActions';
import { brunoTranslationRef } from '../../translation';

const BrunoCard: React.FC = () => {
  const { t } = useTranslationRef(brunoTranslationRef);
  const columns: EntityColumnConfig[] = [
    {
      ...entityDataTableColumns.createEntityRefColumn({
        defaultKind: BRUNO_KIND,
      }),
      label: t('brunoCard.columns.name'),
      header: undefined,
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
