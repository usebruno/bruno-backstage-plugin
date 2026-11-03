import {
  dialogApiRef,
  useApi,
  useTranslationRef,
} from '@backstage/frontend-plugin-api';
import { useAsyncEntity } from '@backstage/plugin-catalog-react';
import EditCollectionDialog from '../components/EditCollectionDialog';
import { brunoTranslationRef } from '../translation';

export default function useEditUiCollection() {
  const { t } = useTranslationRef(brunoTranslationRef);
  const { entity, refresh } = useAsyncEntity();
  const dialogApi = useApi(dialogApiRef);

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
    title: t('entityIconLinks.editEntity'),
    disabled: !entity,
    onClick: edit,
  };
}
