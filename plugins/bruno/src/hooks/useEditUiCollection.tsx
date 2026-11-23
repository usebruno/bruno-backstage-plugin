import {
  dialogApiRef,
  useApi,
  useTranslationRef,
} from '@backstage/frontend-plugin-api';
import { useAsyncEntity } from '@backstage/plugin-catalog-react';
import EditCollectionDialog from '../components/EditCollectionDialog';
import { brunoTranslationRef } from '../translation';
import useUiCollectionPermissions from './useUiCollectionPermissions';

export default function useEditUiCollection() {
  const { t } = useTranslationRef(brunoTranslationRef);
  const { entity, refresh } = useAsyncEntity();
  const dialogApi = useApi(dialogApiRef);
  const { canEdit } = useUiCollectionPermissions(entity);

  const edit = () => {
    if (!entity) {
      return;
    }
    dialogApi.open(({ dialog }) => (
      <EditCollectionDialog
        open
        entity={entity}
        onClose={() => dialog.close()}
        onConfirm={() => {
          dialog.close();
          refresh?.();
        }}
      />
    ));
  };

  return {
    title: t('contextMenu.editEntity'),
    disabled: !canEdit,
    onClick: edit,
  };
}
