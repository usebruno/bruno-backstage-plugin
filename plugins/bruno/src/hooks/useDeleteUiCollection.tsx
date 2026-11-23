import { useNavigate } from 'react-router-dom';
import { useRouteRef } from '@backstage/core-plugin-api';
import {
  dialogApiRef,
  useApi,
  useTranslationRef,
} from '@backstage/frontend-plugin-api';
import { useAsyncEntity } from '@backstage/plugin-catalog-react';
import DeleteCollectionDialog from '../components/DeleteCollectionDialog';
import { catalogIndexRouteRef } from '../routes';
import { brunoTranslationRef } from '../translation';
import useUiCollectionPermissions from './useUiCollectionPermissions';

export default function useDeleteUiCollection() {
  const { t } = useTranslationRef(brunoTranslationRef);
  const { entity } = useAsyncEntity();
  const dialogApi = useApi(dialogApiRef);
  const { canDelete } = useUiCollectionPermissions(entity);
  const navigate = useNavigate();
  const catalogIndexLink = useRouteRef(catalogIndexRouteRef);

  const remove = () => {
    if (!entity) {
      return;
    }
    dialogApi.open(({ dialog }) => (
      <DeleteCollectionDialog
        open
        entity={entity}
        onClose={() => dialog.close()}
        onConfirm={() => {
          dialog.close();
          navigate(catalogIndexLink ? catalogIndexLink() : '/');
        }}
      />
    ));
  };

  return {
    title: t('contextMenu.deleteEntity'),
    disabled: !canDelete,
    onClick: remove,
  };
}
