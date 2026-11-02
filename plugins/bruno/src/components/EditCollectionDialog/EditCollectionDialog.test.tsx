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
    }: {
      title: string;
      setTitle: (title: string) => void;
    }) =>
      (
        <input
          aria-label="title"
          value={title}
          onChange={e => setTitle(e.target.value)}
        />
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

const changeTitle = (title: string) =>
  fireEvent.change(screen.getByLabelText('title'), {
    target: { value: title },
  });

describe('EditCollectionDialog', () => {
  it('saves only the changed fields, posts a toast and confirms', async () => {
    const { brunoApi, toastApi, onConfirm, onClose } = renderDialog();
    changeTitle('Order Service');
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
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
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    changeTitle('Order Service');
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
  });

  it('shows the error and does not confirm when saving fails', async () => {
    const { brunoApi, toastApi, onConfirm } = renderDialog();
    brunoApi.updateCollection.mockRejectedValue(new Error('boom'));
    changeTitle('Order Service');
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(
      await screen.findByText('Could not save the collection: boom'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
    expect(onConfirm).not.toHaveBeenCalled();
    expect(toastApi.post).not.toHaveBeenCalled();
  });

  it('cannot be dismissed while saving', async () => {
    const { brunoApi, onClose } = renderDialog();
    brunoApi.updateCollection.mockReturnValue(new Promise(() => {}));
    changeTitle('Order Service');
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(
      await screen.findByRole('button', { name: 'Saving…' }),
    ).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
  });

  it('closes on escape', () => {
    const { onClose } = renderDialog();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });

  it('closes on cancel', () => {
    const { onClose, brunoApi } = renderDialog();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalled();
    expect(brunoApi.updateCollection).not.toHaveBeenCalled();
  });
});
