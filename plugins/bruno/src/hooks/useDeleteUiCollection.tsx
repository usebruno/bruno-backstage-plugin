import { useNavigate } from 'react-router-dom';
import {
  dialogApiRef,
  toastApiRef,
  useApi,
  useRouteRef,
  useTranslationRef,
} from '@backstage/frontend-plugin-api';
import { useAsyncEntity } from '@backstage/plugin-catalog-react';
import DeleteCollectionDialog from '../components/DeleteCollectionDialog';
import { brunoDashbaordRouteRef } from '../routes';
import { brunoTranslationRef } from '../translation';

export default function useDeleteUiCollection() {
  const { t } = useTranslationRef(brunoTranslationRef);
  const { entity } = useAsyncEntity();
  const dialogApi = useApi(dialogApiRef);
  const toastApi = useApi(toastApiRef);
  const navigate = useNavigate();
  const brunoDashboard = useRouteRef(brunoDashbaordRouteRef);

  const remove = async () => {
    if (!entity) {
      return;
    }
    const deleted = await dialogApi
      .open<boolean>(({ dialog }) => (
        <DeleteCollectionDialog dialog={dialog} entity={entity} />
      ))
      .result();
    if (!deleted) {
      return;
    }
    toastApi.post({
      title: t('deleteDialog.deletedToast.title', {
        name: entity.metadata.name,
      }),
      description: t('deleteDialog.deletedToast.description'),
      status: 'success',
      timeout: 5000,
    });
    if (brunoDashboard) {
      navigate(brunoDashboard());
    }
  };

  return {
    title: t('entityIconLinks.deleteEntity'),
    disabled: !entity,
    onClick: remove,
  };
}
