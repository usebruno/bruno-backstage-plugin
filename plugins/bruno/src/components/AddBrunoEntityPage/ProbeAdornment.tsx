import {
  CircularProgress,
  InputAdornment,
  makeStyles,
} from '@material-ui/core';
import CheckCircleIcon from '@material-ui/icons/CheckCircle';
import { Probe } from '../../api/types';

interface ProbeAdornmentProps {
  probe: Probe;
}

const useStyles = makeStyles(theme => ({
  found: {
    color: theme.palette.success.main,
  },
}));

const ProbeAdornment: React.FC<ProbeAdornmentProps> = ({ probe }) => {
  const classes = useStyles();
  if (probe.status === 'probing') {
    return (
      <InputAdornment position="end">
        <CircularProgress size={16} data-testid="bruno-add-probe-progress" />
      </InputAdornment>
    );
  }
  if (probe.status === 'found') {
    return (
      <InputAdornment position="end">
        <CheckCircleIcon
          fontSize="small"
          className={classes.found}
          data-testid="bruno-add-probe-found"
        />
      </InputAdornment>
    );
  }
  return null;
};

export default ProbeAdornment;
