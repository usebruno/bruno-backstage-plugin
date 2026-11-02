import { MouseEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { HeaderIconLinkRow } from '@backstage/core-components';
import { useRouteRef } from '@backstage/core-plugin-api';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
import {
  EntityInfoCard,
  useAsyncEntity,
  useEntity,
} from '@backstage/plugin-catalog-react';
import EditIcon from '@material-ui/icons/Edit';
import DeleteBinIcon from '../DeleteBinIcon';
import DeleteCollectionDialog from '../DeleteCollectionDialog';
import EditCollectionDialog from '../EditCollectionDialog';
import { isUiBrunoEntity } from '../../extensions/utils';
import useOpenInBrunoIconLinkProps from '../../hooks/useOpenInBrunoIconLinkProps';
import { catalogIndexRouteRef } from '../../routes';
import { brunoTranslationRef } from '../../translation';

type ActionDialog = 'edit' | 'delete';

const BrunoActionsCard: React.FC = () => {
  const { t } = useTranslationRef(brunoTranslationRef);
  const { entity } = useEntity();
  const { refresh } = useAsyncEntity();
  const navigate = useNavigate();
  const catalogIndexLink = useRouteRef(catalogIndexRouteRef);
  const openInBruno = useOpenInBrunoIconLinkProps();
  const [dialog, setDialog] = useState<ActionDialog | null>(null);

  const show =
    (next: ActionDialog) => (event: MouseEvent<HTMLAnchorElement>) => {
      event.preventDefault();
      setDialog(next);
    };
  const close = () => setDialog(null);

  const links = [
    openInBruno,
    ...(isUiBrunoEntity(entity)
      ? [
          {
            label: t('entityIconLinks.editEntity'),
            icon: <EditIcon />,
            onClick: show('edit'),
          },
          {
            label: t('entityIconLinks.deleteEntity'),
            icon: <DeleteBinIcon />,
            onClick: show('delete'),
          },
        ]
      : []),
  ];

  return (
    <>
      <EntityInfoCard title={t('actionsCard.title')}>
        <HeaderIconLinkRow links={links} />
      </EntityInfoCard>
      {dialog === 'edit' && (
        <EditCollectionDialog
          open
          entity={entity}
          onClose={close}
          onConfirm={() => {
            close();
            refresh?.();
          }}
        />
      )}
      {dialog === 'delete' && (
        <DeleteCollectionDialog
          open
          entity={entity}
          onClose={close}
          onConfirm={() => {
            close();
            navigate(catalogIndexLink ? catalogIndexLink() : '/');
          }}
        />
      )}
    </>
  );
};

export default BrunoActionsCard;
