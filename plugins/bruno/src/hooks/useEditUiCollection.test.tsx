import { ReactElement, ReactNode } from 'react';
import { render, renderHook } from '@testing-library/react';
import { Entity } from '@backstage/catalog-model';
import { dialogApiRef } from '@backstage/frontend-plugin-api';
import { TestApiProvider } from '@backstage/frontend-test-utils';
import { makeEntity } from '../components/testUtils';
import useEditUiCollection from './useEditUiCollection';

let mockEntity: Entity | undefined;
const mockRefresh = jest.fn();

let mockAllowed = true;

jest.mock('./useUiCollectionWriteAllowed', () => ({
  __esModule: true,
  default: () => mockAllowed,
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
    mockAllowed = true;
    mockEntity = makeEntity('Bruno', { name: 'orders' });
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

  it('is disabled when runtime writes or the permission do not allow it', () => {
    mockAllowed = false;
    const { result } = renderHook(() => useEditUiCollection(), { wrapper });
    expect(result.current.disabled).toBe(true);
  });

  it('is disabled and does nothing without an entity', () => {
    mockEntity = undefined;
    const { result } = renderHook(() => useEditUiCollection(), { wrapper });
    result.current.onClick();
    expect(result.current.disabled).toBe(true);
    expect(dialogApi.open).not.toHaveBeenCalled();
  });
});
