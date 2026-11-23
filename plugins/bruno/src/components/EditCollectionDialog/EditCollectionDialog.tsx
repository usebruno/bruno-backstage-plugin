import { useState } from 'react';
import useAsync from 'react-use/esm/useAsync';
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
import { Progress } from '@backstage/core-components';
import {
  Entity,
  parseEntityRef,
  stringifyEntityRef,
} from '@backstage/catalog-model';
import { catalogApiRef } from '@backstage/plugin-catalog-react';
import {
  BrunoEntity,
  UpdateCollectionRequest,
} from '@usebruno/backstage-plugin-bruno-common';
import { brunoApiRef } from '../../api/BrunoApi';
import { OPTION_FIELDS } from '../../hooks/useCatalogOptions';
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

interface EditCollectionValues {
  title: string;
  partOf: Entity[];
  partOfRefs: string[];
  owner: Entity | null;
  ownerRef?: string;
}

interface EditCollectionDialogProps {
  open: boolean;
  entity: Entity;
  onClose: () => void;
  onConfirm: () => void;
}

interface EditCollectionFormProps {
  entity: Entity;
  initial: EditCollectionValues;
  saving: boolean;
  setSaving: (saving: boolean) => void;
  onClose: () => void;
  onConfirm: () => void;
}

const EditCollectionForm = ({
  entity,
  initial,
  saving,
  setSaving,
  onClose,
  onConfirm,
}: EditCollectionFormProps) => {
  const classes = useStyles();
  const { t } = useTranslationRef(brunoTranslationRef);
  const brunoApi = useApi(brunoApiRef);
  const toastApi = useApi(toastApiRef);

  const [title, setTitle] = useState(initial.title);
  const [partOf, setPartOf] = useState<Entity[]>(initial.partOf);
  const [owner, setOwner] = useState<Entity | null>(initial.owner);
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
    <>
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
    </>
  );
};

const EditCollectionDialog: React.FC<EditCollectionDialogProps> = ({
  open,
  entity,
  onClose,
  onConfirm,
}) => {
  const { t } = useTranslationRef(brunoTranslationRef);
  const catalogApi = useApi(catalogApiRef);
  const [saving, setSaving] = useState(false);

  const loaded = useAsync(async (): Promise<EditCollectionValues> => {
    const { spec } = entity as BrunoEntity;
    const stubOwner = spec?.owner ? refEntity(spec.owner, 'Group') : null;
    const stubs = [
      ...(stubOwner ? [stubOwner] : []),
      ...(spec?.partOf ?? []).map(ref => refEntity(ref, 'API')),
    ];
    const items = stubs.length
      ? await catalogApi
          .getEntitiesByRefs({
            entityRefs: stubs.map(stub => stringifyEntityRef(stub)),
            fields: OPTION_FIELDS,
          })
          .then(response => response.items)
          .catch(() => [])
      : [];
    const resolved = stubs.map((stub, index) => items[index] ?? stub);
    const owner = stubOwner ? resolved[0] : null;
    const partOf = stubOwner ? resolved.slice(1) : resolved;
    return {
      title: entity.metadata.title ?? entity.metadata.name,
      partOf,
      partOfRefs: partOf.map(api => stringifyEntityRef(api)),
      owner,
      ownerRef: owner ? stringifyEntityRef(owner) : undefined,
    };
  }, [catalogApi, entity]);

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
      {loaded.value ? (
        <EditCollectionForm
          entity={entity}
          initial={loaded.value}
          saving={saving}
          setSaving={setSaving}
          onClose={onClose}
          onConfirm={onConfirm}
        />
      ) : (
        <>
          <DialogContent>
            <Progress />
          </DialogContent>
          <DialogActions>
            <Button data-testid="bruno-edit-dialog-cancel" onClick={onClose}>
              {t('editDialog.cancel')}
            </Button>
          </DialogActions>
        </>
      )}
    </Dialog>
  );
};

export default EditCollectionDialog;
