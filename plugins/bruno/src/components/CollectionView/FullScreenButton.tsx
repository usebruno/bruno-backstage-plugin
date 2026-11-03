import IconButton from '@material-ui/core/IconButton';
import Tooltip from '@material-ui/core/Tooltip';
import FullscreenIcon from '@material-ui/icons/Fullscreen';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
import { brunoTranslationRef } from '../../translation';

interface FullScreenButtonProps {
  onClick: () => void;
}

const FullScreenButton: React.FC<FullScreenButtonProps> = ({ onClick }) => {
  const { t } = useTranslationRef(brunoTranslationRef);

  return (
    <Tooltip title={t('collection.fullScreen.open')}>
      <IconButton
        size="small"
        data-testid="bruno-collection-full-screen-open"
        aria-label={t('collection.fullScreen.open')}
        onClick={onClick}
      >
        <FullscreenIcon />
      </IconButton>
    </Tooltip>
  );
};

export default FullScreenButton;
