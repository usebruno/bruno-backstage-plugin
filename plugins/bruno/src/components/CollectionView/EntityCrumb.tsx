import { ReactNode } from 'react';
import { makeStyles } from '@material-ui/core/styles';
import { Entity } from '@backstage/catalog-model';
import {
  useEntityPresentation,
  useEntityRefLink,
} from '@backstage/plugin-catalog-react';
import { Box, Link } from '@backstage/ui';
import { entityTitle } from '../../lib/brunoEntity';

const useStyles = makeStyles(theme => ({
  crumb: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1),
    minWidth: 0,
  },
  crumbIcon: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    width: '2rem',
    height: '2rem',
    borderRadius: theme.shape.borderRadius,
    color: theme.palette.text.primary,
    '& svg': {
      width: '1rem',
      height: '1rem',
    },
  },
}));

interface EntityCrumbProps {
  entity: Entity;
  icon?: ReactNode;
}

const EntityCrumb: React.FC<EntityCrumbProps> = ({ entity, icon }) => {
  const classes = useStyles();
  const entityRefLink = useEntityRefLink();
  const { Icon } = useEntityPresentation(entity);
  const entityIcon = icon ?? (Icon ? <Icon /> : null);

  return (
    <li className={classes.crumb}>
      {entityIcon && (
        <Box bg="neutral" className={classes.crumbIcon} aria-hidden="true">
          {entityIcon}
        </Box>
      )}
      <Link href={entityRefLink(entity)} standalone variant="body-medium">
        {entityTitle(entity)}
      </Link>
    </li>
  );
};

export default EntityCrumb;
