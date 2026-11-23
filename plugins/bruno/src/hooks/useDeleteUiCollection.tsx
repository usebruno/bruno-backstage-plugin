import { MouseEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { IconLinkVerticalProps } from '@backstage/core-components';
import {
  dialogApiRef,
  toastApiRef,
  useApi,
  useRouteRef,
} from '@backstage/frontend-plugin-api';
import { useAsyncEntity } from '@backstage/plugin-catalog-react';
import DeleteIcon from '@material-ui/icons/Delete';
import DeleteCollectionDialog from '../components/DeleteCollectionDialog';
import { brunoDashbaordRouteRef } from '../routes';

export default function useDeleteUiCollection(): Omit<
  IconLinkVerticalProps,
  'color'
> {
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
      title: `Deleted ${entity.metadata.name}`,
      description:
        'The catalog removes the collection once it has refreshed the Bruno collections.',
      status: 'success',
      timeout: 5000,
    });
    if (brunoDashboard) {
      navigate(brunoDashboard());
    }
  };

  return {
    label: 'Delete Entity',
    icon: <DeleteIcon />,
    disabled: !entity,
    onClick: (event: MouseEvent<HTMLAnchorElement>) => {
      event.preventDefault();
      void remove();
    },
  };
}
