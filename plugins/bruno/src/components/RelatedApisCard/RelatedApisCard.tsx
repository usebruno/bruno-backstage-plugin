import { RELATION_PART_OF } from '@backstage/catalog-model';
import {
  EntityColumnConfig,
  entityDataTableColumns,
  EntityRelationCard,
} from '@backstage/plugin-catalog-react/alpha';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
import { brunoTranslationRef } from '../../translation';

const RelatedApisCard: React.FC = () => {
  const { t } = useTranslationRef(brunoTranslationRef);
  const columns: EntityColumnConfig[] = [
    entityDataTableColumns.createEntityRefColumn({ defaultKind: 'api' }),
    {
      ...entityDataTableColumns.createOwnerColumn(),
      header: undefined,
      isSortable: false,
    },
    {
      ...entityDataTableColumns.createSpecTypeColumn(),
      header: undefined,
      isSortable: false,
    },
    {
      ...entityDataTableColumns.createSpecLifecycleColumn(),
    },
    {
      ...entityDataTableColumns.createMetadataDescriptionColumn(),
      header: undefined,
      isSortable: false,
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
