import { useEffect } from 'react';
import { fireEvent, screen } from '@testing-library/react';
import { useLocation } from 'react-router-dom';
import { Entity } from '@backstage/catalog-model';
import { renderInTestApp, TestAppOptions } from '@backstage/test-utils';
import { AsyncEntityProvider } from '@backstage/plugin-catalog-react';
import { ORIGIN_ANNOTATION } from '@usebruno/backstage-plugin-bruno-common';
import { catalogIndexRouteRef } from '../../routes';
import { makeEntity } from '../testUtils';
import BrunoActionsCard from './BrunoActionsCard';

type DialogProps = {
  open: boolean;
  entity: Entity;
  onClose: () => void;
  onConfirm: () => void;
};

const mockDialogs: Record<string, { props?: DialogProps; mounts: number }> = {
  edit: { mounts: 0 },
  delete: { mounts: 0 },
};

const MockDialog = ({ name, ...props }: DialogProps & { name: string }) => {
  mockDialogs[name].props = props;
  useEffect(() => {
    mockDialogs[name].mounts += 1;
  }, [name]);
  return (
    <div data-testid={`${name}-dialog`}>
      <button onClick={props.onClose}>{`${name} close`}</button>
      <button onClick={props.onConfirm}>{`${name} confirm`}</button>
    </div>
  );
};

jest.mock('../EditCollectionDialog', () => (props: DialogProps) => (
  <MockDialog name="edit" {...props} />
));
jest.mock('../DeleteCollectionDialog', () => (props: DialogProps) => (
  <MockDialog name="delete" {...props} />
));

const Location = () => <div data-testid="path">{useLocation().pathname}</div>;

const url = 'https://github.com/o/r/tree/main/orders';

const uiEntity = () =>
  makeEntity(
    'Bruno',
    { name: 'orders', annotations: { [ORIGIN_ANNOTATION]: 'ui' } },
    { url },
  );

const renderCard = async (
  entity: Entity,
  refresh = jest.fn(),
  options: TestAppOptions = {},
) => {
  await renderInTestApp(
    <AsyncEntityProvider entity={entity} loading={false} refresh={refresh}>
      <BrunoActionsCard />
      <Location />
    </AsyncEntityProvider>,
    { routeEntries: ['/catalog/default/bruno/orders'], ...options },
  );
  return { refresh };
};

describe('BrunoActionsCard', () => {
  const open = jest.spyOn(window, 'open').mockImplementation(() => null);

  beforeEach(() => {
    open.mockClear();
    mockDialogs.edit = { mounts: 0 };
    mockDialogs.delete = { mounts: 0 };
  });

  afterAll(() => open.mockRestore());

  it('opens the collection in Bruno and hides edit and delete for non-UI entities', async () => {
    await renderCard(makeEntity('Bruno', { name: 'orders' }, { url }));
    expect(screen.getByText('Bruno Collection')).toBeInTheDocument();
    expect(screen.queryByText('Edit Entity')).not.toBeInTheDocument();
    expect(screen.queryByText('Delete entity')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: /Open Collection/ }));
    expect(open).toHaveBeenCalledWith(
      expect.any(String),
      '_blank',
      'noopener,noreferrer',
    );
  });

  it('does not link Open Collection without a source url', async () => {
    await renderCard(makeEntity('Bruno', { name: 'orders' }));
    expect(screen.getByText('Open Collection')).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: /Open Collection/ }),
    ).not.toBeInTheDocument();
  });

  it('shows edit and delete for UI entities without opening a dialog', async () => {
    await renderCard(uiEntity());
    expect(
      screen.getByRole('link', { name: /Edit Entity/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /Delete entity/ }),
    ).toBeInTheDocument();
    expect(screen.queryByTestId('edit-dialog')).not.toBeInTheDocument();
    expect(screen.queryByTestId('delete-dialog')).not.toBeInTheDocument();
  });

  it('mounts the edit dialog for the entity and unmounts it on close', async () => {
    const entity = uiEntity();
    await renderCard(entity);
    fireEvent.click(screen.getByRole('link', { name: /Edit Entity/ }));
    expect(screen.getByTestId('edit-dialog')).toBeInTheDocument();
    expect(mockDialogs.edit.props).toMatchObject({ open: true, entity });
    fireEvent.click(screen.getByText('edit close'));
    expect(screen.queryByTestId('edit-dialog')).not.toBeInTheDocument();
  });

  it('unmounts the edit dialog and refreshes the entity on confirm', async () => {
    const { refresh } = await renderCard(uiEntity());
    fireEvent.click(screen.getByRole('link', { name: /Edit Entity/ }));
    fireEvent.click(screen.getByText('edit confirm'));
    expect(screen.queryByTestId('edit-dialog')).not.toBeInTheDocument();
    expect(refresh).toHaveBeenCalled();
  });

  it('unmounts the delete dialog and navigates to the catalog index on confirm', async () => {
    const entity = uiEntity();
    await renderCard(entity, jest.fn(), {
      mountedRoutes: { '/catalog': catalogIndexRouteRef },
    });
    fireEvent.click(screen.getByRole('link', { name: /Delete entity/ }));
    expect(mockDialogs.delete.props).toMatchObject({ open: true, entity });
    expect(screen.getByTestId('path')).toHaveTextContent(
      '/catalog/default/bruno/orders',
    );
    fireEvent.click(screen.getByText('delete confirm'));
    expect(screen.queryByTestId('delete-dialog')).not.toBeInTheDocument();
    expect(screen.getByTestId('path')).toHaveTextContent(/^\/catalog$/);
  });

  it('navigates home on delete confirm when the catalog index is not bound', async () => {
    await renderCard(uiEntity());
    fireEvent.click(screen.getByRole('link', { name: /Delete entity/ }));
    fireEvent.click(screen.getByText('delete confirm'));
    expect(screen.getByTestId('path')).toHaveTextContent(/^\/$/);
  });

  it('remounts the edit dialog when reopened', async () => {
    await renderCard(uiEntity());
    fireEvent.click(screen.getByRole('link', { name: /Edit Entity/ }));
    fireEvent.click(screen.getByText('edit close'));
    fireEvent.click(screen.getByRole('link', { name: /Edit Entity/ }));
    expect(mockDialogs.edit.mounts).toBe(2);
  });
});
