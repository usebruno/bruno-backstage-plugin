import { makeStyles, Typography } from '@material-ui/core';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
import { Probe } from '../../api/types';
import { brunoTranslationRef } from '../../translation';

const useStyles = makeStyles(theme => ({
  hint: {
    marginTop: theme.spacing(0.5),
  },
  found: {
    color: theme.palette.success.main,
  },
}));

interface ProbeVerdictProps {
  probe: Probe;
}

const ProbeVerdict: React.FC<ProbeVerdictProps> = ({ probe }) => {
  const classes = useStyles();
  const { t } = useTranslationRef(brunoTranslationRef);
  switch (probe.status) {
    case 'invalid':
      return (
        <Typography
          variant="body2"
          color="error"
          className={classes.hint}
          data-testid="bruno-add-probe-verdict"
        >
          {probe.message}
        </Typography>
      );
    case 'probing':
      return (
        <Typography
          variant="body2"
          color="textSecondary"
          className={classes.hint}
          data-testid="bruno-add-probe-verdict"
        >
          {t('addCollectionPage.probe.probing')}
        </Typography>
      );
    case 'found':
      return (
        <Typography
          variant="body2"
          className={`${classes.hint} ${classes.found}`}
          data-testid="bruno-add-probe-verdict"
        >
          {probe.manifest.version
            ? t('addCollectionPage.probe.foundWithVersion', {
                manifestPath: <code>{probe.manifest.manifestPath}</code>,
                version: probe.manifest.version,
              })
            : t('addCollectionPage.probe.found', {
                manifestPath: <code>{probe.manifest.manifestPath}</code>,
              })}
        </Typography>
      );
    case 'no-manifest':
      return (
        <Typography
          variant="body2"
          color="error"
          className={classes.hint}
          data-testid="bruno-add-probe-verdict"
        >
          {t('addCollectionPage.probe.noManifest', {
            brunoJson: <code>bruno.json</code>,
            openCollection: <code>opencollection.yaml</code>,
          })}
        </Typography>
      );
    case 'unreadable':
      return (
        <Typography
          variant="body2"
          color="error"
          className={classes.hint}
          data-testid="bruno-add-probe-verdict"
        >
          {t('addCollectionPage.probe.unreadable', { error: probe.message })}
        </Typography>
      );
    default:
      return null;
  }
};

export default ProbeVerdict;
