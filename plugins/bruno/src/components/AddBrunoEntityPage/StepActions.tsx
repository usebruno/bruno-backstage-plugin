import { ReactNode } from 'react';
import { Box, makeStyles } from '@material-ui/core';

interface StepActionsProps {
  children: ReactNode;
}

const useStyles = makeStyles(theme => ({
  actions: {
    display: 'flex',
    alignItems: 'center',
    marginTop: theme.spacing(3),
    '& > * + *': {
      marginLeft: theme.spacing(1),
    },
  },
}));

const StepActions: React.FC<StepActionsProps> = ({ children }) => {
  const classes = useStyles();
  return <Box className={classes.actions}>{children}</Box>;
};

export default StepActions;
