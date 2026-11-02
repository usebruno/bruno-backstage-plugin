import { useNavigate } from 'react-router-dom';
import { useRouteRef } from '@backstage/core-plugin-api';
import { useAsyncEntity } from '@backstage/plugin-catalog-react';
import DeleteCollectionDialog from '../DeleteCollectionDialog';
import EditCollectionDialog from '../EditCollectionDialog';
import { isUiBrunoEntity } from '../../extensions/utils';
import { catalogIndexRouteRef } from '../../routes';

export interface EntityBrunoCollectionDialogProps {
  open: boolean;
  onClose: () => void;
}

export const EditCollectionDialogFromContext = ({
  open,
  onClose,
}: EntityBrunoCollectionDialogProps) => {
  const { entity, refresh } = useAsyncEntity();
  if (!open || !entity || !isUiBrunoEntity(entity)) {
    return null;
  }
  return (
    <EditCollectionDialog
      open
      entity={entity}
      onClose={onClose}
      onConfirm={() => {
        onClose();
        refresh?.();
      }}
    />
  );
};

export const DeleteCollectionDialogFromContext = ({
  open,
  onClose,
}: EntityBrunoCollectionDialogProps) => {
  const { entity } = useAsyncEntity();
  const navigate = useNavigate();
  const catalogIndexLink = useRouteRef(catalogIndexRouteRef);
  if (!open || !entity || !isUiBrunoEntity(entity)) {
    return null;
  }
  return (
    <DeleteCollectionDialog
      open
      entity={entity}
      onClose={onClose}
      onConfirm={() => {
        onClose();
        navigate(catalogIndexLink ? catalogIndexLink() : '/');
      }}
    />
  );
};
