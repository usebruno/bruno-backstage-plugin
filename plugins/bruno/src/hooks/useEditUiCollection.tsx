import { MouseEvent } from 'react';
import { IconLinkVerticalProps } from '@backstage/core-components';
import {
  dialogApiRef,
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

  return {
    label: t('entityIconLinks.editEntity'),
    icon: <EditIcon />,
    disabled: !entity,
    onClick: (event: MouseEvent<HTMLAnchorElement>) => {
      event.preventDefault();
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
    },
  };
}
