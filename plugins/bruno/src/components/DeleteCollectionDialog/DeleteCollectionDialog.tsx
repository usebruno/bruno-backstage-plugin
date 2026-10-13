import { useState } from 'react';
import {
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  makeStyles,
  Typography,
} from '@material-ui/core';
import { DialogApiDialog, useApi } from '@backstage/frontend-plugin-api';
import { Entity } from '@backstage/catalog-model';
import { brunoApiRef } from '../../api/BrunoApi';
import { errorMessage } from '../../lib/errorMessage';

const useStyles = makeStyles(theme => ({
  error: {
    marginTop: theme.spacing(2),
  },
}));

interface DeleteCollectionDialogProps {
  dialog: DialogApiDialog<boolean>;
  entity: Entity;
}

const DeleteCollectionDialog: React.FC<DeleteCollectionDialogProps> = ({
  dialog,
  entity,
}) => {
  const classes = useStyles();
  const brunoApi = useApi(brunoApiRef);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = entity.metadata.name;

  const remove = async () => {
    setDeleting(true);
    setError(null);
    try {
      await brunoApi.deleteCollection(name);
      dialog.close(true);
    } catch (e) {
      setError(errorMessage(e));
      setDeleting(false);
    }
  };

  return (
    <Dialog
      open
      fullWidth
      maxWidth="xs"
      onClose={() => !deleting && dialog.close(false)}
    >
      <DialogTitle>Delete {name}?</DialogTitle>
      <DialogContent>
        <Typography variant="body2">
          The collection and its links to APIs are removed from this Backstage
          instance. The repository is not changed.
        </Typography>
        {error && (
          <Typography variant="body2" color="error" className={classes.error}>
            Could not delete the collection: {error}
          </Typography>
        )}
      </DialogContent>
      <DialogActions>
        <Button disabled={deleting} onClick={() => dialog.close(false)}>
          Cancel
        </Button>
        <Button
          variant="contained"
          color="secondary"
          disabled={deleting}
          startIcon={deleting ? <CircularProgress size={16} /> : undefined}
          onClick={() => void remove()}
        >
          {deleting ? 'Deleting…' : 'Delete'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default DeleteCollectionDialog;
