import { makeStyles } from '@material-ui/core/styles';
import IconButton from '@material-ui/core/IconButton';
import Tooltip from '@material-ui/core/Tooltip';
import CloseIcon from '@material-ui/icons/Close';
import ChevronRightIcon from '@material-ui/icons/ChevronRight';
import { Entity } from '@backstage/catalog-model';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
import { BrunoEntity } from '@usebruno/backstage-plugin-bruno-common';
import { BrunoKindIcon } from '../BrunoLogo';
import { brunoTranslationRef } from '../../translation';
import EntityCrumb from './EntityCrumb';

const useStyles = makeStyles(theme => ({
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing(1),
    flexShrink: 0,
    padding: theme.spacing(1.5, 2.5),
    borderBottom: `1px solid ${theme.palette.divider}`,
  },
  crumbs: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1),
    minWidth: 0,
    margin: 0,
    padding: 0,
    listStyle: 'none',
  },
  separator: {
    display: 'flex',
    alignItems: 'center',
    color: theme.palette.text.secondary,
  },
}));

interface FullScreenHeaderProps {
  entity: BrunoEntity;
  parentEntity?: Entity;
  onClose: () => void;
}

const FullScreenHeader: React.FC<FullScreenHeaderProps> = ({
  entity,
  parentEntity,
  onClose,
}) => {
  const { t } = useTranslationRef(brunoTranslationRef);
  const classes = useStyles();

  return (
    <header className={classes.header}>
      <nav
        aria-label={t('collection.fullScreen.breadcrumbs')}
        data-testid="bruno-collection-breadcrumbs"
      >
        <ol className={classes.crumbs}>
          {parentEntity && (
            <>
              <EntityCrumb entity={parentEntity} />
              <li aria-hidden="true" className={classes.separator}>
                <ChevronRightIcon fontSize="small" />
              </li>
            </>
          )}
          <EntityCrumb entity={entity} icon={<BrunoKindIcon />} />
        </ol>
      </nav>
      <Tooltip title={t('collection.fullScreen.close')}>
        <IconButton
          size="small"
          data-testid="bruno-collection-full-screen-close"
          aria-label={t('collection.fullScreen.close')}
          onClick={onClose}
        >
          <CloseIcon />
        </IconButton>
      </Tooltip>
    </header>
  );
};

export default FullScreenHeader;
