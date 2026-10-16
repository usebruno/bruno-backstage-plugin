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
import {
  DialogApiDialog,
  useApi,
  useTranslationRef,
} from '@backstage/frontend-plugin-api';
import { Entity } from '@backstage/catalog-model';
import { brunoApiRef } from '../../api/BrunoApi';
import { errorMessage } from '../../lib/errorMessage';
import { brunoTranslationRef } from '../../translation';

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
  const { t } = useTranslationRef(brunoTranslationRef);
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
      <DialogTitle>{t('deleteDialog.title', { name })}</DialogTitle>
      <DialogContent>
        <Typography variant="body2">{t('deleteDialog.description')}</Typography>
        {error && (
          <Typography variant="body2" color="error" className={classes.error}>
            {t('deleteDialog.deleteError', { error })}
          </Typography>
        )}
      </DialogContent>
      <DialogActions>
        <Button disabled={deleting} onClick={() => dialog.close(false)}>
          {t('deleteDialog.cancel')}
        </Button>
        <Button
          variant="contained"
          color="secondary"
          disabled={deleting}
          startIcon={deleting ? <CircularProgress size={16} /> : undefined}
          onClick={() => void remove()}
        >
          {deleting ? t('deleteDialog.deleting') : t('deleteDialog.delete')}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default DeleteCollectionDialog;
