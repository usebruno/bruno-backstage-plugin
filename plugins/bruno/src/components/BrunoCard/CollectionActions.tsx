import { useNavigate } from 'react-router-dom';
import IconButton from '@material-ui/core/IconButton';
import Tooltip from '@material-ui/core/Tooltip';
import DescriptionIcon from '@material-ui/icons/Description';
import { useEntityRefLink } from '@backstage/plugin-catalog-react';
import { BrunoEntity } from '@usebruno/backstage-plugin-bruno-common';
import { sourceUrl } from '../../lib/brunoEntity';
import useOpenInBruno from '../../hooks/useOpenInBruno';
import { BrunoIconColor } from '../BrunoLogo';

interface CollectionActionsProps {
  collection: BrunoEntity;
}

const CollectionActions: React.FC<CollectionActionsProps> = ({
  collection,
}) => {
  const navigate = useNavigate();
  const entityLink = useEntityRefLink();
  const url = sourceUrl(collection);
  const openInBruno = useOpenInBruno(url);

  return (
    <>
      <Tooltip title="Fetch in Bruno">
        <span>
          <IconButton
            size="small"
            aria-label={`Fetch ${collection.metadata.name} in Bruno`}
            disabled={!url}
            onClick={() => openInBruno.openDeepLink()}
          >
            <BrunoIconColor fontSize="small" />
          </IconButton>
        </span>
      </Tooltip>
      <Tooltip title="View Bruno API Docs">
        <IconButton
          size="small"
          aria-label={`View Bruno API Docs for ${collection.metadata.name}`}
          onClick={() => navigate(`${entityLink(collection)}/api-docs`)}
        >
          <DescriptionIcon fontSize="small" />
        </IconButton>
      </Tooltip>
    </>
  );
};

export default CollectionActions;
