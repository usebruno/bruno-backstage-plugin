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
  toastApiRef,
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
  open: boolean;
  entity: Entity;
  onClose: () => void;
  onConfirm: () => void;
}

const DeleteCollectionDialog: React.FC<DeleteCollectionDialogProps> = ({
  open,
  entity,
  onClose,
  onConfirm,
}) => {
  const classes = useStyles();
  const { t } = useTranslationRef(brunoTranslationRef);
  const brunoApi = useApi(brunoApiRef);
  const toastApi = useApi(toastApiRef);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = entity.metadata.name;

  const remove = async () => {
    setDeleting(true);
    setError(null);
    try {
      await brunoApi.deleteCollection(name);
      toastApi.post({
        title: t('deleteDialog.deletedToast.title', { name }),
        description: t('deleteDialog.deletedToast.description'),
        status: 'success',
        timeout: 5000,
      });
      onConfirm();
    } catch (e) {
      setError(errorMessage(e));
      setDeleting(false);
    }
  };

  return (
    <Dialog
      data-testid="bruno-delete-dialog"
      open={open}
      fullWidth
      maxWidth="xs"
      onClose={() => !deleting && onClose()}
    >
      <DialogTitle>{t('deleteDialog.title', { name })}</DialogTitle>
      <DialogContent>
        <Typography variant="body2">{t('deleteDialog.description')}</Typography>
        {error && (
          <Typography
            variant="body2"
            color="error"
            className={classes.error}
            data-testid="bruno-delete-dialog-error"
          >
            {t('deleteDialog.deleteError', { error })}
          </Typography>
        )}
      </DialogContent>
      <DialogActions>
        <Button
          data-testid="bruno-delete-dialog-cancel"
          disabled={deleting}
          onClick={onClose}
        >
          {t('deleteDialog.cancel')}
        </Button>
        <Button
          data-testid="bruno-delete-dialog-confirm"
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
