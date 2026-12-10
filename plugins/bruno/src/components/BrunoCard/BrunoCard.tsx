import { RELATION_HAS_PART } from '@backstage/catalog-model';
import {
  EntityColumnConfig,
  EntityRelationCard,
  entityDataTableColumns,
} from '@backstage/plugin-catalog-react/alpha';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
import { BRUNO_KIND } from '@usebruno/backstage-plugin-bruno-common';
import { brunoTranslationRef } from '../../translation';

const BrunoCard: React.FC = () => {
  const { t } = useTranslationRef(brunoTranslationRef);
  const columns: EntityColumnConfig[] = [
    entityDataTableColumns.createEntityRefColumn({ defaultKind: 'bruno' }),
    {
      ...entityDataTableColumns.createOwnerColumn(),
      header: undefined,
      isSortable: false,
    },
    {
      ...entityDataTableColumns.createMetadataDescriptionColumn(),
      header: undefined,
      isSortable: false,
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
