import { ReactElement, ReactNode } from 'react';
import { act, render, renderHook, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { Entity } from '@backstage/catalog-model';
import { dialogApiRef } from '@backstage/frontend-plugin-api';
import { TestApiProvider } from '@backstage/frontend-test-utils';
import { makeEntity } from '../components/testUtils';
import useDeleteUiCollection from './useDeleteUiCollection';

let mockEntity: Entity | undefined;

jest.mock('@backstage/plugin-catalog-react', () => ({
  useAsyncEntity: () => ({ entity: mockEntity }),
}));

type DialogProps = {
  open: boolean;
  entity: Entity;
  onClose: () => void;
  onConfirm: () => void;
};

let mockDialogProps: DialogProps;

jest.mock(
  '../components/DeleteCollectionDialog',
  () => (props: DialogProps) => {
    mockDialogProps = props;
    return null;
  },
);

const dialogApi = { open: jest.fn() };

const Location = () => <div data-testid="path">{useLocation().pathname}</div>;

const wrapper = ({ children }: { children: ReactNode }) => (
  <MemoryRouter initialEntries={['/catalog/default/bruno/orders']}>
    <TestApiProvider apis={[[dialogApiRef, dialogApi]]}>
      {children}
      <Location />
    </TestApiProvider>
  </MemoryRouter>
);

const clickAndRenderDialog = () => {
  const { result } = renderHook(() => useDeleteUiCollection(), { wrapper });
  result.current.onClick();
  const dialog = { close: jest.fn() };
  const [renderDialog] = dialogApi.open.mock.calls[0];
  render(renderDialog({ dialog }) as ReactElement);
  return { dialog };
};

describe('useDeleteUiCollection', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockEntity = makeEntity('Bruno', { name: 'orders' });
  });

  it('opens the delete dialog for the entity', () => {
    clickAndRenderDialog();
    expect(mockDialogProps).toMatchObject({ open: true, entity: mockEntity });
  });

  it('closes the dialog and navigates home on confirm', () => {
    const { dialog } = clickAndRenderDialog();
    let pathOnClose: string | null = null;
    dialog.close.mockImplementation(() => {
      pathOnClose = screen.getByTestId('path').textContent;
    });
    act(() => mockDialogProps.onConfirm());
    expect(dialog.close).toHaveBeenCalled();
    expect(pathOnClose).toBe('/catalog/default/bruno/orders');
    expect(screen.getByTestId('path')).toHaveTextContent(/^\/$/);
  });

  it('only closes the dialog on close', () => {
    const { dialog } = clickAndRenderDialog();
    act(() => mockDialogProps.onClose());
    expect(dialog.close).toHaveBeenCalled();
    expect(screen.getByTestId('path')).toHaveTextContent(
      '/catalog/default/bruno/orders',
    );
  });

  it('is disabled and does nothing without an entity', () => {
    mockEntity = undefined;
    const { result } = renderHook(() => useDeleteUiCollection(), { wrapper });
    result.current.onClick();
    expect(result.current.disabled).toBe(true);
    expect(dialogApi.open).not.toHaveBeenCalled();
  });
});
