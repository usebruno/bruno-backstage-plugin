import { Button } from '@material-ui/core';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
import { CollectionDetailsState } from '../../hooks/useCollectionDetails';
import { validateEntityName, validateEntityTitle } from '../../lib/entityName';
import CollectionRefFields from '../CollectionRefFields';
import { brunoTranslationRef } from '../../translation';
import StepActions from './StepActions';

interface CollectionMetaFieldsProps {
  collectionDetails: CollectionDetailsState;
  onBack: () => void;
  onNext: () => void;
}

const CollectionMetaFields: React.FC<CollectionMetaFieldsProps> = ({
  collectionDetails,
  onBack,
  onNext,
}) => {
  const { name, title, setName, setTitle, owner, setOwner, setPartOf, partOf } =
    collectionDetails;
  const { t } = useTranslationRef(brunoTranslationRef);
  const nameError = validateEntityName(name, t);
  const titleError = validateEntityTitle(title, t);
  const ownerError = owner
    ? undefined
    : t('addCollectionPage.metaFields.ownerRequired');
  const canContinue = !nameError && !titleError && !ownerError;

  return (
    <>
      <CollectionRefFields
        name={name}
        title={title}
        setName={setName}
        setTitle={setTitle}
        partOf={partOf}
        owner={owner}
        setPartOf={setPartOf}
        setOwner={setOwner}
      />
      <StepActions>
        <Button data-testid="bruno-add-describe-back" onClick={onBack}>
          {t('addCollectionPage.metaFields.back')}
        </Button>
        <Button
          data-testid="bruno-add-describe-next"
          variant="contained"
          color="primary"
          disabled={!canContinue}
          onClick={onNext}
        >
          {t('addCollectionPage.metaFields.next')}
        </Button>
      </StepActions>
    </>
  );
};

export default CollectionMetaFields;
