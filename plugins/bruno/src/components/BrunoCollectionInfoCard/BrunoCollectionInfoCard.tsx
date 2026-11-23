import { useMemo } from 'react';
import Button from '@material-ui/core/Button';
import Divider from '@material-ui/core/Divider';
import Typography from '@material-ui/core/Typography';
import { darken, makeStyles } from '@material-ui/core/styles';
import OpenInNewIcon from '@material-ui/icons/OpenInNew';
import { MarkdownContent } from '@backstage/core-components';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
import { EntityInfoCard, useEntity } from '@backstage/plugin-catalog-react';
import { BrunoIconColor } from '../BrunoLogo';
import useOpenInBruno from '../../hooks/useOpenInBruno';
import { collectionDocs, sourceUrl } from '../../lib/brunoEntity';
import { brunoTranslationRef } from '../../translation';

const BRUNO_PRIMARY_BUTTON = {
  light: { background: 'hsl(33, 80%, 46%)', text: '#ffffff' },
  dark: { background: 'hsl(39, 74%, 59%)', text: '#000000' },
};

const useStyles = makeStyles(theme => {
  const button = BRUNO_PRIMARY_BUTTON[theme.palette.type];
  return {
    title: {
      display: 'flex',
      alignItems: 'center',
      gap: theme.spacing(1),
    },
    headerAction: {
      display: 'flex',
      alignItems: 'center',
      minHeight: theme.spacing(6),
    },
    openInBruno: {
      backgroundColor: button.background,
      color: button.text,
      '&:hover': {
        backgroundColor: darken(button.background, 0.1),
      },
    },
    divider: {
      marginBottom: theme.spacing(2),
    },
    docsTitle: {
      color: theme.palette.text.secondary,
      textTransform: 'uppercase',
      fontSize: '10px',
      fontWeight: 'bold',
      letterSpacing: 0.5,
      marginBottom: theme.spacing(1),
    },
    markdown: {
      ...theme.typography.body2,
      color: theme.palette.text.primary,
      '& > :first-child': {
        marginTop: 0,
      },
      '& > :last-child': {
        marginBottom: 0,
      },
      '& h1': {
        ...theme.typography.h5,
        margin: theme.spacing(3, 0, 1.5),
      },
      '& h2': {
        ...theme.typography.h6,
        margin: theme.spacing(3, 0, 1),
      },
      '& h3': {
        ...theme.typography.subtitle1,
        fontWeight: theme.typography.fontWeightBold,
        margin: theme.spacing(2, 0, 1),
      },
      '& h4, & h5, & h6': {
        ...theme.typography.subtitle2,
        margin: theme.spacing(2, 0, 1),
      },
      '& p, & ul, & ol, & blockquote, & table, & pre': {
        margin: theme.spacing(0, 0, 1.5),
      },
      '& ul, & ol': {
        paddingLeft: theme.spacing(3),
      },
      '& li': {
        marginBottom: theme.spacing(0.5),
      },
      '& blockquote': {
        paddingLeft: theme.spacing(2),
        borderLeft: `4px solid ${theme.palette.divider}`,
        color: theme.palette.text.secondary,
      },
      '& code': {
        fontFamily: 'monospace',
        fontSize: '0.875em',
      },
      '& hr': {
        border: 0,
        borderTop: `1px solid ${theme.palette.divider}`,
        margin: theme.spacing(2, 0),
      },
      '& th': {
        ...theme.typography.subtitle2,
        textAlign: 'left',
      },
      '& td': {
        ...theme.typography.body2,
        padding: theme.spacing(1),
        lineHeight: theme.typography.body2.lineHeight,
      },
    },
  };
});

const BrunoCollectionInfoCard = () => {
  const classes = useStyles();
  const { t } = useTranslationRef(brunoTranslationRef);
  const { entity } = useEntity();
  const url = sourceUrl(entity);
  const { openDeepLink } = useOpenInBruno(url);

  const docs = useMemo(() => collectionDocs(entity), [entity]);

  return (
    <EntityInfoCard
      title={
        <span className={classes.title}>
          <BrunoIconColor />
          {t('collectionInfoCard.title')}
        </span>
      }
      headerActions={
        <div className={classes.headerAction}>
          <Button
            data-testid="bruno-info-card-open-in-bruno"
            className={classes.openInBruno}
            variant="contained"
            disableElevation
            startIcon={<OpenInNewIcon />}
            disabled={!url}
            onClick={openDeepLink}
          >
            {t('collectionInfoCard.actions.openInBruno')}
          </Button>
        </div>
      }
    >
      <Divider className={classes.divider} />
      <Typography
        variant="inherit"
        component="h2"
        className={classes.docsTitle}
      >
        {t('collectionInfoCard.docs.title')}
      </Typography>
      {docs ? (
        <MarkdownContent
          className={classes.markdown}
          content={docs}
          dialect="gfm"
          linkTarget="_blank"
        />
      ) : (
        <Typography
          variant="body2"
          color="textSecondary"
          data-testid="bruno-info-card-docs-empty"
        >
          {t('collectionInfoCard.docs.empty')}
        </Typography>
      )}
    </EntityInfoCard>
  );
};

export default BrunoCollectionInfoCard;
