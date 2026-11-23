import { ReactElement, ReactNode } from 'react';
import { act, render, renderHook, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { Entity } from '@backstage/catalog-model';
import { dialogApiRef } from '@backstage/frontend-plugin-api';
import { TestApiProvider } from '@backstage/frontend-test-utils';
import { makeEntity } from '../components/testUtils';
import useDeleteUiCollection from './useDeleteUiCollection';

let mockEntity: Entity | undefined;
let mockCatalogIndexLink: (() => string) | undefined;

jest.mock('@backstage/core-plugin-api', () => ({
  ...jest.requireActual('@backstage/core-plugin-api'),
  useRouteRef: () => mockCatalogIndexLink,
}));

let mockAllowed: boolean;
let mockRuntimeWrites: boolean;

jest.mock('@backstage/plugin-permission-react', () => ({
  usePermission: () => ({ allowed: mockAllowed, loading: false }),
}));

jest.mock('./useRuntimeWritesEnabled', () => ({
  __esModule: true,
  default: () => mockRuntimeWrites,
}));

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
    mockAllowed = true;
    mockRuntimeWrites = true;
    mockCatalogIndexLink = () => '/catalog';
  });

  it('opens the delete dialog for the entity', () => {
    clickAndRenderDialog();
    expect(mockDialogProps).toMatchObject({ open: true, entity: mockEntity });
  });

  it('closes the dialog and navigates to the catalog index on confirm', () => {
    const { dialog } = clickAndRenderDialog();
    let pathOnClose: string | null = null;
    dialog.close.mockImplementation(() => {
      pathOnClose = screen.getByTestId('path').textContent;
    });
    act(() => mockDialogProps.onConfirm());
    expect(dialog.close).toHaveBeenCalled();
    expect(pathOnClose).toBe('/catalog/default/bruno/orders');
    expect(screen.getByTestId('path')).toHaveTextContent(/^\/catalog$/);
  });

  it('navigates home on confirm when the catalog index is not bound', () => {
    mockCatalogIndexLink = undefined;
    clickAndRenderDialog();
    act(() => mockDialogProps.onConfirm());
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

  it('is enabled when the user may delete and runtime writes are on', () => {
    const { result } = renderHook(() => useDeleteUiCollection(), { wrapper });
    expect(result.current.disabled).toBe(false);
  });

  it('is disabled when the delete permission is denied', () => {
    mockAllowed = false;
    const { result } = renderHook(() => useDeleteUiCollection(), { wrapper });
    expect(result.current.disabled).toBe(true);
  });

  it('is disabled when runtime writes are off', () => {
    mockRuntimeWrites = false;
    const { result } = renderHook(() => useDeleteUiCollection(), { wrapper });
    expect(result.current.disabled).toBe(true);
  });
});
