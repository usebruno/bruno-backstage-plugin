import { ReactElement, ReactNode } from 'react';
import { render, renderHook } from '@testing-library/react';
import { Entity } from '@backstage/catalog-model';
import { dialogApiRef } from '@backstage/frontend-plugin-api';
import { TestApiProvider } from '@backstage/frontend-test-utils';
import { makeEntity } from '../components/testUtils';
import useEditUiCollection from './useEditUiCollection';

let mockEntity: Entity | undefined;
const mockRefresh = jest.fn();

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
  useAsyncEntity: () => ({ entity: mockEntity, refresh: mockRefresh }),
}));

type DialogProps = {
  open: boolean;
  entity: Entity;
  onClose: () => void;
  onConfirm: () => void;
};

let mockDialogProps: DialogProps;

jest.mock('../components/EditCollectionDialog', () => (props: DialogProps) => {
  mockDialogProps = props;
  return null;
});

const dialogApi = { open: jest.fn() };

const wrapper = ({ children }: { children: ReactNode }) => (
  <TestApiProvider apis={[[dialogApiRef, dialogApi]]}>
    {children}
  </TestApiProvider>
);

const clickAndRenderDialog = () => {
  const { result } = renderHook(() => useEditUiCollection(), { wrapper });
  result.current.onClick();
  const dialog = { close: jest.fn() };
  const [renderDialog] = dialogApi.open.mock.calls[0];
  render(renderDialog({ dialog }) as ReactElement);
  return { dialog };
};

describe('useEditUiCollection', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockEntity = makeEntity('Bruno', { name: 'orders' });
    mockAllowed = true;
    mockRuntimeWrites = true;
  });

  it('opens the edit dialog for the entity', () => {
    clickAndRenderDialog();
    expect(mockDialogProps).toMatchObject({ open: true, entity: mockEntity });
  });

  it('closes the dialog and refreshes the entity on confirm', () => {
    const { dialog } = clickAndRenderDialog();
    mockDialogProps.onConfirm();
    expect(dialog.close).toHaveBeenCalled();
    expect(mockRefresh).toHaveBeenCalled();
    expect(dialog.close.mock.invocationCallOrder[0]).toBeLessThan(
      mockRefresh.mock.invocationCallOrder[0],
    );
  });

  it('only closes the dialog on close', () => {
    const { dialog } = clickAndRenderDialog();
    mockDialogProps.onClose();
    expect(dialog.close).toHaveBeenCalled();
    expect(mockRefresh).not.toHaveBeenCalled();
  });

  it('is disabled and does nothing without an entity', () => {
    mockEntity = undefined;
    const { result } = renderHook(() => useEditUiCollection(), { wrapper });
    result.current.onClick();
    expect(result.current.disabled).toBe(true);
    expect(dialogApi.open).not.toHaveBeenCalled();
  });

  it('is enabled when the user may edit and runtime writes are on', () => {
    const { result } = renderHook(() => useEditUiCollection(), { wrapper });
    expect(result.current.disabled).toBe(false);
  });

  it('is disabled when the update permission is denied', () => {
    mockAllowed = false;
    const { result } = renderHook(() => useEditUiCollection(), { wrapper });
    expect(result.current.disabled).toBe(true);
  });

  it('is disabled when runtime writes are off', () => {
    mockRuntimeWrites = false;
    const { result } = renderHook(() => useEditUiCollection(), { wrapper });
    expect(result.current.disabled).toBe(true);
  });
});
