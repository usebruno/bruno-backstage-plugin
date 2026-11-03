import { ReactElement } from 'react';
import { fireEvent, screen } from '@testing-library/react';
import { useLocation } from 'react-router-dom';
import { Entity } from '@backstage/catalog-model';
import { renderInTestApp, TestAppOptions } from '@backstage/test-utils';
import { AsyncEntityProvider } from '@backstage/plugin-catalog-react';
import { ORIGIN_ANNOTATION } from '@usebruno/backstage-plugin-bruno-common';
import { catalogIndexRouteRef } from '../../routes';
import { makeEntity } from '../testUtils';
import {
  DeleteCollectionDialogFromContext,
  EditCollectionDialogFromContext,
} from './LegacyCollectionDialogs';

type DialogProps = {
  open: boolean;
  entity: Entity;
  onClose: () => void;
  onConfirm: () => void;
};

const mockDialogProps: Record<string, DialogProps | undefined> = {};

const MockDialog = ({ name, ...props }: DialogProps & { name: string }) => {
  mockDialogProps[name] = props;
  return (
    <div data-testid={`stub-${name}-dialog`}>
      <button data-testid={`stub-${name}-close`} onClick={props.onClose}>
        close
      </button>
      <button data-testid={`stub-${name}-confirm`} onClick={props.onConfirm}>
        confirm
      </button>
    </div>
  );
};

jest.mock('../EditCollectionDialog', () => (props: DialogProps) => (
  <MockDialog name="edit" {...props} />
));
jest.mock('../DeleteCollectionDialog', () => (props: DialogProps) => (
  <MockDialog name="delete" {...props} />
));

const Location = () => (
  <div data-testid="stub-location">{useLocation().pathname}</div>
);

const url = 'https://github.com/o/r/tree/main/orders';

const uiEntity = () =>
  makeEntity(
    'Bruno',
    { name: 'orders', annotations: { [ORIGIN_ANNOTATION]: 'ui' } },
    { url },
  );

const renderDialog = async (
  dialog: ReactElement,
  entity: Entity,
  refresh = jest.fn(),
  options: TestAppOptions = {},
) => {
  await renderInTestApp(
    <AsyncEntityProvider entity={entity} loading={false} refresh={refresh}>
      {dialog}
      <Location />
    </AsyncEntityProvider>,
    { routeEntries: ['/catalog/default/bruno/orders'], ...options },
  );
  return { refresh };
};

describe('EditCollectionDialogFromContext', () => {
  beforeEach(() => {
    delete mockDialogProps.edit;
  });

  it('renders nothing when closed', async () => {
    await renderDialog(
      <EditCollectionDialogFromContext open={false} onClose={jest.fn()} />,
      uiEntity(),
    );
    expect(screen.queryByTestId('stub-edit-dialog')).not.toBeInTheDocument();
  });

  it('renders nothing for entities not created in the UI', async () => {
    await renderDialog(
      <EditCollectionDialogFromContext open onClose={jest.fn()} />,
      makeEntity('Bruno', { name: 'orders' }, { url }),
    );
    expect(screen.queryByTestId('stub-edit-dialog')).not.toBeInTheDocument();
  });

  it('opens the dialog for the entity and closes it', async () => {
    const entity = uiEntity();
    const onClose = jest.fn();
    await renderDialog(
      <EditCollectionDialogFromContext open onClose={onClose} />,
      entity,
    );
    expect(mockDialogProps.edit).toMatchObject({ open: true, entity });
    fireEvent.click(screen.getByTestId('stub-edit-close'));
    expect(onClose).toHaveBeenCalled();
  });

  it('closes and refreshes the entity on confirm', async () => {
    const onClose = jest.fn();
    const { refresh } = await renderDialog(
      <EditCollectionDialogFromContext open onClose={onClose} />,
      uiEntity(),
    );
    fireEvent.click(screen.getByTestId('stub-edit-confirm'));
    expect(onClose).toHaveBeenCalled();
    expect(refresh).toHaveBeenCalled();
  });
});

describe('DeleteCollectionDialogFromContext', () => {
  beforeEach(() => {
    delete mockDialogProps.delete;
  });

  it('renders nothing when closed', async () => {
    await renderDialog(
      <DeleteCollectionDialogFromContext open={false} onClose={jest.fn()} />,
      uiEntity(),
    );
    expect(screen.queryByTestId('stub-delete-dialog')).not.toBeInTheDocument();
  });

  it('renders nothing for entities not created in the UI', async () => {
    await renderDialog(
      <DeleteCollectionDialogFromContext open onClose={jest.fn()} />,
      makeEntity('Bruno', { name: 'orders' }, { url }),
    );
    expect(screen.queryByTestId('stub-delete-dialog')).not.toBeInTheDocument();
  });

  it('opens the dialog for the entity and closes it', async () => {
    const entity = uiEntity();
    const onClose = jest.fn();
    await renderDialog(
      <DeleteCollectionDialogFromContext open onClose={onClose} />,
      entity,
    );
    expect(mockDialogProps.delete).toMatchObject({ open: true, entity });
    fireEvent.click(screen.getByTestId('stub-delete-close'));
    expect(onClose).toHaveBeenCalled();
    expect(screen.getByTestId('stub-location')).toHaveTextContent(
      '/catalog/default/bruno/orders',
    );
  });

  it('closes and navigates to the catalog index on confirm', async () => {
    const onClose = jest.fn();
    await renderDialog(
      <DeleteCollectionDialogFromContext open onClose={onClose} />,
      uiEntity(),
      jest.fn(),
      { mountedRoutes: { '/catalog': catalogIndexRouteRef } },
    );
    fireEvent.click(screen.getByTestId('stub-delete-confirm'));
    expect(onClose).toHaveBeenCalled();
    expect(screen.getByTestId('stub-location')).toHaveTextContent(
      /^\/catalog$/,
    );
  });

  it('navigates home on confirm when the catalog index is not bound', async () => {
    await renderDialog(
      <DeleteCollectionDialogFromContext open onClose={jest.fn()} />,
      uiEntity(),
    );
    fireEvent.click(screen.getByTestId('stub-delete-confirm'));
    expect(screen.getByTestId('stub-location')).toHaveTextContent(/^\/$/);
  });
});
