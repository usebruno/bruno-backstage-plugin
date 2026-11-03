import { useMemo, useState } from 'react';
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
import {
  Entity,
  parseEntityRef,
  stringifyEntityRef,
} from '@backstage/catalog-model';
import {
  BrunoEntity,
  UpdateCollectionRequest,
} from '@usebruno/backstage-plugin-bruno-common';
import { brunoApiRef } from '../../api/BrunoApi';
import { validateEntityTitle } from '../../lib/entityName';
import { errorMessage } from '../../lib/errorMessage';
import CollectionRefFields from '../CollectionRefFields';
import { brunoTranslationRef } from '../../translation';

const useStyles = makeStyles(theme => ({
  error: {
    marginTop: theme.spacing(2),
  },
}));

function refEntity(ref: string, defaultKind: string): Entity {
  const { kind, namespace, name } = parseEntityRef(ref, {
    defaultKind,
    defaultNamespace: 'default',
  });
  return {
    apiVersion: 'backstage.io/v1alpha1',
    kind,
    metadata: { name, namespace },
  };
}

function sameRefs(a: string[], b: string[]): boolean {
  const refs = new Set(a);
  return a.length === b.length && b.every(ref => refs.has(ref));
}

interface EditCollectionDialogProps {
  open: boolean;
  entity: Entity;
  onClose: () => void;
  onConfirm: () => void;
}

const EditCollectionDialog: React.FC<EditCollectionDialogProps> = ({
  open,
  entity,
  onClose,
  onConfirm,
}) => {
  const classes = useStyles();
  const { t } = useTranslationRef(brunoTranslationRef);
  const brunoApi = useApi(brunoApiRef);
  const toastApi = useApi(toastApiRef);
  const { spec } = entity as BrunoEntity;

  const initial = useMemo(() => {
    const partOf = (spec?.partOf ?? []).map(ref => refEntity(ref, 'API'));
    const owner = spec?.owner ? refEntity(spec.owner, 'Group') : null;
    return {
      title: entity.metadata.title ?? entity.metadata.name,
      partOf,
      partOfRefs: partOf.map(api => stringifyEntityRef(api)),
      owner,
      ownerRef: owner ? stringifyEntityRef(owner) : undefined,
    };
  }, [entity, spec]);

  const [title, setTitle] = useState(initial.title);
  const [partOf, setPartOf] = useState<Entity[]>(initial.partOf);
  const [owner, setOwner] = useState<Entity | null>(initial.owner);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const partOfRefs = partOf.map(api => stringifyEntityRef(api));
  const ownerRef = owner ? stringifyEntityRef(owner) : undefined;
  const changes: UpdateCollectionRequest = {
    ...(title !== initial.title && { title }),
    ...(ownerRef !== initial.ownerRef && { owner: ownerRef }),
    ...(!sameRefs(partOfRefs, initial.partOfRefs) && { partOf: partOfRefs }),
  };

  const titleError = validateEntityTitle(title, t);
  const ownerError = owner ? undefined : t('editDialog.ownerRequired');
  const canSave =
    !titleError && !ownerError && !saving && Object.keys(changes).length > 0;

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await brunoApi.updateCollection(entity.metadata.name, changes);
      toastApi.post({
        title: t('editDialog.savedToast.title', { name: entity.metadata.name }),
        description: t('editDialog.savedToast.description'),
        status: 'success',
        timeout: 5000,
      });
      onConfirm();
    } catch (e) {
      setError(errorMessage(e));
      setSaving(false);
    }
  };

  return (
    <Dialog
      data-testid="bruno-edit-dialog"
      open={open}
      fullWidth
      maxWidth="sm"
      onClose={() => !saving && onClose()}
    >
      <DialogTitle>
        {t('editDialog.title', { name: entity.metadata.name })}
      </DialogTitle>
      <DialogContent>
        <CollectionRefFields
          name={entity.metadata.name}
          title={title}
          setTitle={setTitle}
          nameDisabled
          partOf={partOf}
          owner={owner}
          setPartOf={setPartOf}
          setOwner={setOwner}
          disabled={saving}
        />
        {error && (
          <Typography
            variant="body2"
            color="error"
            className={classes.error}
            data-testid="bruno-edit-dialog-error"
          >
            {t('editDialog.saveError', { error })}
          </Typography>
        )}
      </DialogContent>
      <DialogActions>
        <Button
          data-testid="bruno-edit-dialog-cancel"
          disabled={saving}
          onClick={onClose}
        >
          {t('editDialog.cancel')}
        </Button>
        <Button
          data-testid="bruno-edit-dialog-save"
          variant="contained"
          color="primary"
          disabled={!canSave}
          startIcon={saving ? <CircularProgress size={16} /> : undefined}
          onClick={() => void save()}
        >
          {saving ? t('editDialog.saving') : t('editDialog.save')}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default EditCollectionDialog;
