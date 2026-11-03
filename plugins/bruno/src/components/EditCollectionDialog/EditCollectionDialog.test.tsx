import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { toastApiRef } from '@backstage/frontend-plugin-api';
import { TestApiProvider } from '@backstage/frontend-test-utils';
import { brunoApiRef } from '../../api/BrunoApi';
import { makeEntity } from '../testUtils';
import EditCollectionDialog from './EditCollectionDialog';

jest.mock(
  '../CollectionRefFields',
  () =>
    ({
      title,
      setTitle,
      setOwner,
    }: {
      title: string;
      setTitle: (title: string) => void;
      setOwner: (owner: null) => void;
    }) =>
      (
        <>
          <input
            data-testid="stub-title"
            value={title}
            onChange={e => setTitle(e.target.value)}
          />
          <button data-testid="stub-clear-owner" onClick={() => setOwner(null)}>
            clear owner
          </button>
        </>
      ),
);

const entity = makeEntity(
  'Bruno',
  { name: 'orders', title: 'Orders' },
  { owner: 'group:default/team', partOf: ['api:default/orders'] },
);

const renderDialog = () => {
  const brunoApi = { updateCollection: jest.fn().mockResolvedValue({}) };
  const toastApi = { post: jest.fn() };
  const onClose = jest.fn();
  const onConfirm = jest.fn();
  render(
    <TestApiProvider
      apis={[
        [brunoApiRef, brunoApi],
        [toastApiRef, toastApi],
      ]}
    >
      <EditCollectionDialog
        open
        entity={entity}
        onClose={onClose}
        onConfirm={onConfirm}
      />
    </TestApiProvider>,
  );
  return { brunoApi, toastApi, onClose, onConfirm };
};

const saveButton = () => screen.getByTestId('bruno-edit-dialog-save');

const changeTitle = (title: string) =>
  fireEvent.change(screen.getByTestId('stub-title'), {
    target: { value: title },
  });

describe('EditCollectionDialog', () => {
  it('saves only the changed fields, posts a toast and confirms', async () => {
    const { brunoApi, toastApi, onConfirm, onClose } = renderDialog();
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

  it('disables save until something changes', () => {
    renderDialog();
    expect(saveButton()).toBeDisabled();
    changeTitle('Order Service');
    expect(saveButton()).toBeEnabled();
  });

  it('shows the error and does not confirm when saving fails', async () => {
    const { brunoApi, toastApi, onConfirm } = renderDialog();
    brunoApi.updateCollection.mockRejectedValue(new Error('boom'));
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

  it('closes on escape', () => {
    const { onClose } = renderDialog();
    fireEvent.keyDown(screen.getByTestId('bruno-edit-dialog'), {
      key: 'Escape',
    });
    expect(onClose).toHaveBeenCalled();
  });

  it('closes on cancel', () => {
    const { onClose, brunoApi } = renderDialog();
    fireEvent.click(screen.getByTestId('bruno-edit-dialog-cancel'));
    expect(onClose).toHaveBeenCalled();
    expect(brunoApi.updateCollection).not.toHaveBeenCalled();
  });

  it('disables save with an invalid title', () => {
    renderDialog();
    changeTitle('Order Service');
    expect(saveButton()).toBeEnabled();
    changeTitle(' ');
    expect(saveButton()).toBeDisabled();
    changeTitle('x'.repeat(256));
    expect(saveButton()).toBeDisabled();
  });

  it('disables save when the owner is cleared', () => {
    renderDialog();
    changeTitle('Order Service');
    fireEvent.click(screen.getByTestId('stub-clear-owner'));
    expect(saveButton()).toBeDisabled();
  });
});
