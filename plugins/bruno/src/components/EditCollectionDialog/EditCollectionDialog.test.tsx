import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { toastApiRef } from '@backstage/frontend-plugin-api';
import { TestApiProvider } from '@backstage/frontend-test-utils';
import { Entity } from '@backstage/catalog-model';
import { catalogApiRef } from '@backstage/plugin-catalog-react';
import { brunoApiRef } from '../../api/BrunoApi';
import { OPTION_FIELDS } from '../../hooks/useCatalogOptions';
import { makeEntity } from '../testUtils';
import EditCollectionDialog from './EditCollectionDialog';

const label = (entity: Entity) =>
  `${entity.kind}:${entity.metadata.name}:${entity.metadata.title ?? ''}`;

const githubApi: Entity = {
  apiVersion: 'backstage.io/v1alpha1',
  kind: 'API',
  metadata: { name: 'github', namespace: 'default', title: 'GitHub API' },
};

const editorsGroup: Entity = {
  apiVersion: 'backstage.io/v1alpha1',
  kind: 'Group',
  metadata: { name: 'editors', namespace: 'default' },
};

jest.mock(
  '../CollectionRefFields',
  () =>
    ({
      title,
      setTitle,
      owner,
      partOf,
      setOwner,
      setPartOf,
    }: {
      title: string;
      setTitle: (title: string) => void;
      owner: Entity | null;
      partOf: Entity[];
      setOwner: (owner: Entity | null) => void;
      setPartOf: (partOf: Entity[]) => void;
    }) =>
      (
        <>
          <input
            data-testid="stub-title"
            value={title}
            onChange={e => setTitle(e.target.value)}
          />
          <span data-testid="stub-owner">{owner ? label(owner) : ''}</span>
          <span data-testid="stub-part-of">{partOf.map(label).join(',')}</span>
          <button data-testid="stub-clear-owner" onClick={() => setOwner(null)}>
            clear owner
          </button>
          <button
            data-testid="stub-set-owner"
            onClick={() => setOwner(editorsGroup)}
          >
            set owner
          </button>
          <button
            data-testid="stub-add-api"
            onClick={() => setPartOf([...partOf, githubApi])}
          >
            add api
          </button>
        </>
      ),
);

const entity = makeEntity(
  'Bruno',
  { name: 'orders', title: 'Orders' },
  { owner: 'group:default/team', partOf: ['api:default/orders', 'payments'] },
);

const teamGroup: Entity = {
  apiVersion: 'backstage.io/v1alpha1',
  kind: 'Group',
  metadata: { name: 'team', namespace: 'default', title: 'Team' },
};

const ordersApi: Entity = {
  apiVersion: 'backstage.io/v1alpha1',
  kind: 'API',
  metadata: { name: 'orders', namespace: 'default', title: 'Orders API' },
};

const renderDialog = ({
  dialogEntity = entity,
  getEntitiesByRefs = jest
    .fn()
    .mockResolvedValue({ items: [teamGroup, ordersApi, null] }),
}: {
  dialogEntity?: Entity;
  getEntitiesByRefs?: jest.Mock;
} = {}) => {
  const brunoApi = { updateCollection: jest.fn().mockResolvedValue({}) };
  const catalogApi = { getEntitiesByRefs };
  const toastApi = { post: jest.fn() };
  const onClose = jest.fn();
  const onConfirm = jest.fn();
  render(
    <TestApiProvider
      apis={[
        [brunoApiRef, brunoApi],
        [catalogApiRef, catalogApi],
        [toastApiRef, toastApi],
      ]}
    >
      <EditCollectionDialog
        open
        entity={dialogEntity}
        onClose={onClose}
        onConfirm={onConfirm}
      />
    </TestApiProvider>,
  );
  return { brunoApi, catalogApi, toastApi, onClose, onConfirm };
};

const saveButton = () => screen.getByTestId('bruno-edit-dialog-save');

const loaded = () => screen.findByTestId('stub-title');

const changeTitle = (title: string) =>
  fireEvent.change(screen.getByTestId('stub-title'), {
    target: { value: title },
  });

describe('EditCollectionDialog', () => {
  it('shows the resolved owner and APIs, falling back to the refs', async () => {
    const { catalogApi } = renderDialog();
    expect(await loaded()).toHaveValue('Orders');
    expect(catalogApi.getEntitiesByRefs).toHaveBeenCalledWith({
      entityRefs: [
        'group:default/team',
        'api:default/orders',
        'api:default/payments',
      ],
      fields: OPTION_FIELDS,
    });
    expect(screen.getByTestId('stub-owner')).toHaveTextContent(
      'Group:team:Team',
    );
    expect(screen.getByTestId('stub-part-of')).toHaveTextContent(
      'API:orders:Orders API,API:payments:',
    );
    expect(saveButton()).toBeDisabled();
  });

  it('keeps save disabled when resolved names differ in casing', async () => {
    const { brunoApi } = renderDialog({
      getEntitiesByRefs: jest.fn().mockResolvedValue({
        items: [
          { ...teamGroup, metadata: { ...teamGroup.metadata, name: 'Team' } },
          { ...ordersApi, metadata: { ...ordersApi.metadata, name: 'Orders' } },
          null,
        ],
      }),
    });
    await loaded();
    expect(saveButton()).toBeDisabled();
    changeTitle('Order Service');
    fireEvent.click(saveButton());
    await waitFor(() =>
      expect(brunoApi.updateCollection).toHaveBeenCalledWith('orders', {
        title: 'Order Service',
      }),
    );
  });

  it('falls back to the refs when the lookup fails', async () => {
    const { brunoApi } = renderDialog({
      getEntitiesByRefs: jest.fn().mockRejectedValue(new Error('offline')),
    });
    await loaded();
    expect(screen.getByTestId('stub-owner')).toHaveTextContent('group:team:');
    expect(screen.getByTestId('stub-part-of')).toHaveTextContent(
      'api:orders:,API:payments:',
    );
    expect(saveButton()).toBeDisabled();
    changeTitle('Order Service');
    fireEvent.click(saveButton());
    await waitFor(() =>
      expect(brunoApi.updateCollection).toHaveBeenCalledWith('orders', {
        title: 'Order Service',
      }),
    );
  });

  it('skips the lookup without an owner or APIs', async () => {
    const { catalogApi } = renderDialog({
      dialogEntity: makeEntity('Bruno', { name: 'orders' }),
    });
    expect(await loaded()).toHaveValue('orders');
    expect(catalogApi.getEntitiesByRefs).not.toHaveBeenCalled();
    expect(screen.getByTestId('stub-owner')).toHaveTextContent('');
    expect(screen.getByTestId('stub-part-of')).toHaveTextContent('');
  });

  it('shows a progress indicator and only cancel while loading', async () => {
    const { onClose } = renderDialog();
    expect(screen.getByTestId('progress')).toBeInTheDocument();
    expect(
      screen.queryByTestId('bruno-edit-dialog-save'),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('bruno-edit-dialog-cancel'));
    expect(onClose).toHaveBeenCalled();
    await loaded();
  });

  it('saves only the changed title, posts a toast and confirms', async () => {
    const { brunoApi, toastApi, onConfirm, onClose } = renderDialog();
    await loaded();
    changeTitle('Order Service');
    fireEvent.click(saveButton());
    await waitFor(() => expect(onConfirm).toHaveBeenCalled());
    expect(brunoApi.updateCollection).toHaveBeenCalledWith('orders', {
      title: 'Order Service',
    });
    expect(toastApi.post).toHaveBeenCalledWith({
      title: 'Saved orders',
      description:
        'The catalog shows the changes once it has reprocessed the collection.',
      status: 'success',
      timeout: 5000,
    });
    expect(onClose).not.toHaveBeenCalled();
  });

  it('saves only the changed owner', async () => {
    const { brunoApi } = renderDialog();
    await loaded();
    fireEvent.click(screen.getByTestId('stub-set-owner'));
    fireEvent.click(saveButton());
    await waitFor(() =>
      expect(brunoApi.updateCollection).toHaveBeenCalledWith('orders', {
        owner: 'group:default/editors',
      }),
    );
  });

  it('saves only the changed APIs', async () => {
    const { brunoApi } = renderDialog();
    await loaded();
    fireEvent.click(screen.getByTestId('stub-add-api'));
    fireEvent.click(saveButton());
    await waitFor(() =>
      expect(brunoApi.updateCollection).toHaveBeenCalledWith('orders', {
        partOf: [
          'api:default/orders',
          'api:default/payments',
          'api:default/github',
        ],
      }),
    );
  });

  it('disables save until something changes', async () => {
    renderDialog();
    await loaded();
    expect(saveButton()).toBeDisabled();
    changeTitle('Order Service');
    expect(saveButton()).toBeEnabled();
    changeTitle('Orders');
    expect(saveButton()).toBeDisabled();
  });

  it('shows the error and does not confirm when saving fails', async () => {
    const { brunoApi, toastApi, onConfirm } = renderDialog();
    brunoApi.updateCollection.mockRejectedValue(new Error('boom'));
    await loaded();
    changeTitle('Order Service');
    fireEvent.click(saveButton());
    expect(
      await screen.findByTestId('bruno-edit-dialog-error'),
    ).toHaveTextContent('Could not save the collection: boom');
    expect(saveButton()).toBeEnabled();
    expect(onConfirm).not.toHaveBeenCalled();
    expect(toastApi.post).not.toHaveBeenCalled();
  });

  it('cannot be dismissed while saving', async () => {
    const { brunoApi, onClose } = renderDialog();
    brunoApi.updateCollection.mockReturnValue(new Promise(() => {}));
    await loaded();
    changeTitle('Order Service');
    fireEvent.click(saveButton());
    await waitFor(() => expect(saveButton()).toHaveTextContent('Saving…'));
    expect(saveButton()).toBeDisabled();
    expect(screen.getByTestId('bruno-edit-dialog-cancel')).toBeDisabled();
    fireEvent.keyDown(screen.getByTestId('bruno-edit-dialog'), {
      key: 'Escape',
    });
    expect(onClose).not.toHaveBeenCalled();
  });

  it('closes on escape', async () => {
    const { onClose } = renderDialog();
    await loaded();
    fireEvent.keyDown(screen.getByTestId('bruno-edit-dialog'), {
      key: 'Escape',
    });
    expect(onClose).toHaveBeenCalled();
  });

  it('closes on cancel', async () => {
    const { onClose, brunoApi } = renderDialog();
    await loaded();
    fireEvent.click(screen.getByTestId('bruno-edit-dialog-cancel'));
    expect(onClose).toHaveBeenCalled();
    expect(brunoApi.updateCollection).not.toHaveBeenCalled();
  });

  it('disables save with an invalid title', async () => {
    renderDialog();
    await loaded();
    changeTitle('Order Service');
    expect(saveButton()).toBeEnabled();
    changeTitle(' ');
    expect(saveButton()).toBeDisabled();
    changeTitle('x'.repeat(256));
    expect(saveButton()).toBeDisabled();
  });

  it('disables save when the owner is cleared', async () => {
    renderDialog();
    await loaded();
    changeTitle('Order Service');
    fireEvent.click(screen.getByTestId('stub-clear-owner'));
    expect(saveButton()).toBeDisabled();
  });
});
