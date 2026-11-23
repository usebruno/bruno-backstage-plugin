import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { toastApiRef } from '@backstage/frontend-plugin-api';
import { TestApiProvider } from '@backstage/frontend-test-utils';
import { brunoApiRef } from '../../api/BrunoApi';
import { makeEntity } from '../testUtils';
import DeleteCollectionDialog from './DeleteCollectionDialog';

const entity = makeEntity('Bruno', { name: 'orders' });

const renderDialog = (open = true) => {
  const brunoApi = { deleteCollection: jest.fn().mockResolvedValue({}) };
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
      <DeleteCollectionDialog
        open={open}
        entity={entity}
        onClose={onClose}
        onConfirm={onConfirm}
      />
    </TestApiProvider>,
  );
  return { brunoApi, toastApi, onClose, onConfirm };
};

describe('DeleteCollectionDialog', () => {
  it('renders nothing when closed', () => {
    renderDialog(false);
    expect(screen.queryByTestId('bruno-delete-dialog')).not.toBeInTheDocument();
  });

  it('deletes the collection, posts a toast and confirms', async () => {
    const { brunoApi, toastApi, onConfirm, onClose } = renderDialog();
    expect(screen.getByTestId('bruno-delete-dialog')).toHaveTextContent(
      'Delete orders?',
    );
    fireEvent.click(screen.getByTestId('bruno-delete-dialog-confirm'));
    await waitFor(() => expect(onConfirm).toHaveBeenCalled());
    expect(brunoApi.deleteCollection).toHaveBeenCalledWith('orders');
    expect(toastApi.post).toHaveBeenCalledWith({
      title: 'Deleted orders',
      description:
        'The catalog removes the collection once it has refreshed the Bruno collections.',
      status: 'success',
      timeout: 5000,
    });
    expect(onClose).not.toHaveBeenCalled();
  });

  it('shows the error and keeps the dialog open when deleting fails', async () => {
    const { brunoApi, toastApi, onConfirm } = renderDialog();
    brunoApi.deleteCollection.mockRejectedValue(new Error('boom'));
    fireEvent.click(screen.getByTestId('bruno-delete-dialog-confirm'));
    expect(
      await screen.findByTestId('bruno-delete-dialog-error'),
    ).toHaveTextContent('Could not delete the collection: boom');
    expect(screen.getByTestId('bruno-delete-dialog-confirm')).toBeEnabled();
    expect(screen.getByTestId('bruno-delete-dialog-cancel')).toBeEnabled();
    expect(onConfirm).not.toHaveBeenCalled();
    expect(toastApi.post).not.toHaveBeenCalled();
  });

  it('closes on cancel', () => {
    const { onClose, brunoApi } = renderDialog();
    fireEvent.click(screen.getByTestId('bruno-delete-dialog-cancel'));
    expect(onClose).toHaveBeenCalled();
    expect(brunoApi.deleteCollection).not.toHaveBeenCalled();
  });
});
