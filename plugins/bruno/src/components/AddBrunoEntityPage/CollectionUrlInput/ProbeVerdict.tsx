import { makeStyles, Typography } from '@material-ui/core';
import { Probe } from '../../../api/types';

const useStyles = makeStyles(theme => ({
  field: {
    marginTop: theme.spacing(2),
  },
  hint: {
    marginTop: theme.spacing(0.5),
  },
  found: {
    color: theme.palette.success.main,
  },
  actions: {
    display: 'flex',
    marginTop: theme.spacing(3),
    '& > * + *': {
      marginLeft: theme.spacing(1),
    },
  },
  methodDetail: {
    marginLeft: theme.spacing(4),
    marginBottom: theme.spacing(1),
  },
  list: {
    margin: 0,
    paddingLeft: theme.spacing(2.5),
    '& > li': {
      marginBottom: theme.spacing(1),
    },
  },
}));

interface ProbeVerdictProps {
  probe: Probe;
}

const ProbeVerdict: React.FC<ProbeVerdictProps> = ({ probe }) => {
  const classes = useStyles();
  switch (probe.status) {
    case 'invalid':
      return (
        <Typography variant="body2" color="error" className={classes.hint}>
          {probe.message}
        </Typography>
      );
    case 'probing':
      return (
        <Typography
          variant="body2"
          color="textSecondary"
          className={classes.hint}
        >
          Looking for a Bruno collection at this URL…
        </Typography>
      );
    case 'found':
      return (
        <Typography
          variant="body2"
          className={`${classes.hint} ${classes.found}`}
        >
          Found <code>{probe.manifest.manifestPath}</code>
          {probe.manifest.version ? ` (version ${probe.manifest.version})` : ''}
          .
        </Typography>
      );
    case 'no-manifest':
      return (
        <Typography variant="body2" color="error" className={classes.hint}>
          No <code>bruno.json</code> or <code>opencollection.yaml</code> found
          at this URL. Point at the folder that holds the collection, not at the
          repository root, if the collection lives in a subdirectory.
        </Typography>
      );
    case 'unreadable':
      return (
        <Typography variant="body2" color="error" className={classes.hint}>
          Backstage could not read this URL: {probe.message}
        </Typography>
      );
    default:
      return null;
  }
};

export default ProbeVerdict;
