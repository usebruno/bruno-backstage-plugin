import { MouseEvent } from 'react';
import { IconLinkVerticalProps } from '@backstage/core-components';
import {
  dialogApiRef,
  toastApiRef,
  useApi,
} from '@backstage/frontend-plugin-api';
import { useAsyncEntity } from '@backstage/plugin-catalog-react';
import EditIcon from '@material-ui/icons/Edit';
import EditCollectionDialog from '../components/EditCollectionDialog';

export default function useEditUiCollection(): Omit<
  IconLinkVerticalProps,
  'color'
> {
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
      title: `Saved ${entity.metadata.name}`,
      description:
        'The catalog shows the changes once it has reprocessed the collection.',
      status: 'success',
      timeout: 5000,
    });
    refresh?.();
  };

  return {
    label: 'Edit Entity',
    icon: <EditIcon />,
    disabled: !entity,
    onClick: (event: MouseEvent<HTMLAnchorElement>) => {
      event.preventDefault();
      void edit();
    },
  };
}
