import { renderHook } from '@testing-library/react';
import { Entity } from '@backstage/catalog-model';
import {
  brunoCollectionDeletePermission,
  brunoCollectionUpdatePermission,
} from '@usebruno/backstage-plugin-bruno-common';
import { makeEntity } from '../components/testUtils';
import useUiCollectionPermissions from './useUiCollectionPermissions';

let mockAllowed: Record<string, boolean>;
let mockRuntimeWrites: boolean;
const mockUsePermission = jest.fn();

jest.mock('@backstage/plugin-permission-react', () => ({
  usePermission: (input: { permission: { name: string } }) => {
    mockUsePermission(input);
    return { allowed: mockAllowed[input.permission.name], loading: false };
  },
}));

jest.mock('./useRuntimeWritesEnabled', () => ({
  __esModule: true,
  default: () => mockRuntimeWrites,
}));

const render = (entity?: Entity) =>
  renderHook(() => useUiCollectionPermissions(entity)).result.current;

describe('useUiCollectionPermissions', () => {
  const entity = makeEntity('Bruno', { name: 'orders' });

  beforeEach(() => {
    jest.clearAllMocks();
    mockAllowed = {
      [brunoCollectionUpdatePermission.name]: true,
      [brunoCollectionDeletePermission.name]: true,
    };
    mockRuntimeWrites = true;
  });

  it('allows edit and delete when both permissions are granted', () => {
    expect(render(entity)).toEqual({ canEdit: true, canDelete: true });
  });

  it('denies edit when the update permission is denied', () => {
    mockAllowed[brunoCollectionUpdatePermission.name] = false;
    expect(render(entity)).toEqual({ canEdit: false, canDelete: true });
  });

  it('denies delete when the delete permission is denied', () => {
    mockAllowed[brunoCollectionDeletePermission.name] = false;
    expect(render(entity)).toEqual({ canEdit: true, canDelete: false });
  });

  it('denies both when runtime writes are off', () => {
    mockRuntimeWrites = false;
    expect(render(entity)).toEqual({ canEdit: false, canDelete: false });
  });

  it('denies both without an entity', () => {
    expect(render()).toEqual({ canEdit: false, canDelete: false });
    expect(mockUsePermission).toHaveBeenCalledWith(
      expect.objectContaining({ resourceRef: undefined }),
    );
  });

  it('checks both permissions against the entity ref', () => {
    render(entity);
    expect(mockUsePermission).toHaveBeenCalledWith({
      permission: brunoCollectionUpdatePermission,
      resourceRef: 'bruno:default/orders',
    });
    expect(mockUsePermission).toHaveBeenCalledWith({
      permission: brunoCollectionDeletePermission,
      resourceRef: 'bruno:default/orders',
    });
  });
});
