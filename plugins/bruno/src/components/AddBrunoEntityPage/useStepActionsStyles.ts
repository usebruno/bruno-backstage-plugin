import { makeStyles } from '@material-ui/core';

export const useStepActionsStyles = makeStyles(theme => ({
  actions: {
    display: 'flex',
    alignItems: 'center',
    marginTop: theme.spacing(3),
    '& > * + *': {
      marginLeft: theme.spacing(1),
    },
  },
}));
