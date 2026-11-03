import { useNavigate } from 'react-router-dom';
import IconButton from '@material-ui/core/IconButton';
import Tooltip from '@material-ui/core/Tooltip';
import ImportContactsIcon from '@material-ui/icons/ImportContacts';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
import { useEntityRefLink } from '@backstage/plugin-catalog-react';
import { BrunoEntity } from '@usebruno/backstage-plugin-bruno-common';
import { sourceUrl } from '../../lib/brunoEntity';
import useOpenInBruno from '../../hooks/useOpenInBruno';
import { BrunoIconColor } from '../BrunoLogo';
import { brunoTranslationRef } from '../../translation';

interface CollectionActionsProps {
  collection: BrunoEntity;
}

const CollectionActions: React.FC<CollectionActionsProps> = ({
  collection,
}) => {
  const { t } = useTranslationRef(brunoTranslationRef);
  const navigate = useNavigate();
  const { name } = collection.metadata;
  const entityLink = useEntityRefLink();
  const url = sourceUrl(collection);
  const openInBruno = useOpenInBruno(url);

  return (
    <>
      <Tooltip title={t('collectionActions.openInBruno.tooltip')}>
        <span>
          <IconButton
            size="small"
            data-testid={`bruno-card-open-in-bruno-${name}`}
            aria-label={t('collectionActions.openInBruno.ariaLabel', { name })}
            disabled={!url}
            onClick={() => openInBruno.openDeepLink()}
          >
            <BrunoIconColor fontSize="small" />
          </IconButton>
        </span>
      </Tooltip>
      <Tooltip title={t('collectionActions.viewCollection.tooltip')}>
        <IconButton
          size="small"
          data-testid={`bruno-card-view-collection-${name}`}
          aria-label={t('collectionActions.viewCollection.ariaLabel', { name })}
          onClick={() => navigate(`${entityLink(collection)}/collection`)}
        >
          <ImportContactsIcon fontSize="small" />
        </IconButton>
      </Tooltip>
    </>
  );
};

export default CollectionActions;
