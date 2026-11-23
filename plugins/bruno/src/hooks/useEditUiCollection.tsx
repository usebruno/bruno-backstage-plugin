import { MouseEvent } from 'react';
import { IconLinkVerticalProps } from '@backstage/core-components';
import {
  dialogApiRef,
  toastApiRef,
  useApi,
  useTranslationRef,
} from '@backstage/frontend-plugin-api';
import { useAsyncEntity } from '@backstage/plugin-catalog-react';
import EditIcon from '@material-ui/icons/Edit';
import EditCollectionDialog from '../components/EditCollectionDialog';
import { brunoTranslationRef } from '../translation';

export default function useEditUiCollection(): Omit<
  IconLinkVerticalProps,
  'color'
> {
  const { t } = useTranslationRef(brunoTranslationRef);
  const { entity, refresh } = useAsyncEntity();
  const dialogApi = useApi(dialogApiRef);
  const toastApi = useApi(toastApiRef);

  const edit = async () => {
    if (!entity) {
      return;
    }
    const saved = await dialogApi
      .open<boolean>(({ dialog }) => (
        <EditCollectionDialog dialog={dialog} entity={entity} />
      ))
      .result();
    if (!saved) {
      return;
    }
    toastApi.post({
      title: t('editDialog.savedToast.title', { name: entity.metadata.name }),
      description: t('editDialog.savedToast.description'),
      status: 'success',
      timeout: 5000,
    });
    refresh?.();
  };

  return {
    label: t('entityIconLinks.editEntity'),
    icon: <EditIcon />,
    disabled: !entity,
    onClick: (event: MouseEvent<HTMLAnchorElement>) => {
      event.preventDefault();
      void edit();
    },
  };
}
