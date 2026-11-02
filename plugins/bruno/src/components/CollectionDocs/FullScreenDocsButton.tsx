import { makeStyles } from '@material-ui/core/styles';
import IconButton from '@material-ui/core/IconButton';
import Tooltip from '@material-ui/core/Tooltip';
import FullscreenIcon from '@material-ui/icons/Fullscreen';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
import { brunoTranslationRef } from '../../translation';

const ENTITY_TABS_HEIGHT = 36;

const useStyles = makeStyles(theme => ({
  toolbar: {
    position: 'relative',
    zIndex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-end',
    height: ENTITY_TABS_HEIGHT,
    marginTop: -(ENTITY_TABS_HEIGHT + theme.spacing(2.5)),
    marginBottom: theme.spacing(2.5),
    pointerEvents: 'none',
    '& > *': {
      pointerEvents: 'auto',
    },
  },
  inline: {
    display: 'flex',
    alignItems: 'center',
  },
}));

interface FullScreenDocsButtonProps {
  onClick: () => void;
  inline?: boolean;
}

const FullScreenDocsButton: React.FC<FullScreenDocsButtonProps> = ({
  onClick,
  inline = false,
}) => {
  const { t } = useTranslationRef(brunoTranslationRef);
  const classes = useStyles();

  return (
    <div className={inline ? classes.inline : classes.toolbar}>
      <Tooltip title={t('apiDocs.fullScreen.open')}>
        <IconButton
          size="small"
          aria-label={t('apiDocs.fullScreen.open')}
          onClick={onClick}
        >
          <FullscreenIcon />
        </IconButton>
      </Tooltip>
    </div>
  );
};

export default FullScreenDocsButton;
