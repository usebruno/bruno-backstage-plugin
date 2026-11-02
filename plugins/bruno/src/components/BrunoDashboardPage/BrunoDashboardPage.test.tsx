import { render, screen } from '@testing-library/react';
import { makeEntity } from '../testUtils';
import BrunoDashboardPage from './BrunoDashboardPage';

const catalogTable = jest.fn();
const kindPicker = jest.fn();
const userListPicker = jest.fn();
let entityList: Record<string, unknown>;

jest.mock('@backstage/plugin-catalog', () => {
  const columns = jest.requireActual('@backstage/plugin-catalog').CatalogTable
    .columns;
  const CatalogTable = (props: any) => {
    catalogTable(props);
    return <h2>{props.title}</h2>;
  };
  CatalogTable.columns = columns;
  return { CatalogTable };
});

jest.mock('@backstage/plugin-catalog-react', () => {
  const Passthrough = ({ children }: any) => <>{children}</>;
  const CatalogFilterLayout = Object.assign(Passthrough, {
    Filters: Passthrough,
    Content: Passthrough,
  });
  return {
    ...jest.requireActual('@backstage/plugin-catalog-react'),
    EntityListProvider: Passthrough,
    CatalogFilterLayout,
    EntityKindPicker: (props: unknown) => {
      kindPicker(props);
      return null;
    },
    UserListPicker: (props: unknown) => {
      userListPicker(props);
      return null;
    },
    EntityOwnerPicker: () => null,
    EntityTagPicker: () => null,
    useEntityList: () => entityList,
  };
});

jest.mock('@backstage/ui', () => ({
  Header: ({ title, customActions }: any) => (
    <header>
      <h1>{title}</h1>
      {customActions}
    </header>
  ),
}));

jest.mock('@backstage/core-components', () => ({
  ...jest.requireActual('@backstage/core-components'),
  Content: ({ children }: any) => <main>{children}</main>,
  CreateButton: ({ title, to }: any) => <a href={to}>{title}</a>,
}));

jest.mock('@backstage/frontend-plugin-api', () =>
  jest.requireActual('../testUtils').frontendPluginApiMock(),
);

jest.mock('@backstage/core-plugin-api', () => ({
  ...jest.requireActual('@backstage/core-plugin-api'),
  useRouteRef: () => () => '/bruno/add',
}));

describe('BrunoDashboardPage', () => {
  beforeEach(() => {
    entityList = {
      filters: {},
      totalItems: 4,
      totalItemsLoading: false,
      loading: false,
    };
    catalogTable.mockClear();
  });

  it('links Add Bruno Collection to the add page', () => {
    render(<BrunoDashboardPage />);
    expect(
      screen.getByRole('link', { name: 'Add Bruno Collection' }),
    ).toHaveAttribute('href', '/bruno/add');
  });

  it('limits the list to Bruno entities and starts on all', () => {
    render(<BrunoDashboardPage />);
    expect(kindPicker).toHaveBeenCalledWith({
      initialFilter: 'bruno',
      hidden: true,
    });
    expect(userListPicker).toHaveBeenCalledWith({ initialFilter: 'all' });
  });

  it('titles the table with the user filter and count', () => {
    render(<BrunoDashboardPage />);
    expect(screen.getByText('All Bruno Collections (4)')).toBeInTheDocument();
  });

  it('uses the singular title for a single collection', () => {
    entityList.filters = { user: { value: 'owned' } };
    entityList.totalItems = 1;
    render(<BrunoDashboardPage />);
    expect(screen.getByText('Owned Bruno Collection (1)')).toBeInTheDocument();
  });

  it('uses the plural title for the selected user filter', () => {
    entityList.filters = { user: { value: 'starred' } };
    entityList.totalItems = 2;
    render(<BrunoDashboardPage />);
    expect(
      screen.getByText('Starred Bruno Collections (2)'),
    ).toBeInTheDocument();
  });

  it('omits the count while loading', () => {
    entityList.totalItemsLoading = true;
    render(<BrunoDashboardPage />);
    expect(screen.getByText('All Bruno Collections')).toBeInTheDocument();
  });

  it('renders the version from entity metadata', () => {
    render(<BrunoDashboardPage />);
    const { columns } = catalogTable.mock.calls[0][0];
    const versionColumn = columns.find((c: any) => c.title === 'Version');
    expect(
      versionColumn.render({
        entity: makeEntity('Bruno', { version: '3.1' }),
      }),
    ).toBe('3.1');
  });
});
