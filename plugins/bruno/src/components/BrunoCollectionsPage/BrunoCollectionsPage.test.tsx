import { render, screen } from '@testing-library/react';
import { makeEntity } from '../testUtils';
import BrunoCollectionsPage from './BrunoCollectionsPage';

const catalogTable = jest.fn();
const kindPicker = jest.fn();
const userListPicker = jest.fn();
let entityList: Record<string, unknown>;
let registerLink: (() => string) | undefined;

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

jest.mock('@backstage/frontend-plugin-api', () => ({
  ...jest.requireActual('@backstage/frontend-plugin-api'),
  useRouteRef: () => registerLink,
}));

describe('BrunoCollectionsPage', () => {
  beforeEach(() => {
    entityList = {
      filters: {},
      totalItems: 4,
      totalItemsLoading: false,
      loading: false,
    };
    registerLink = () => '/catalog-import';
    catalogTable.mockClear();
  });

  it('links Add Bruno Collection to the register route', () => {
    render(<BrunoCollectionsPage />);
    expect(
      screen.getByRole('link', { name: 'Add Bruno Collection' }),
    ).toHaveAttribute('href', '/catalog-import');
  });

  it('renders the button without a target when the route is not bound', () => {
    registerLink = undefined;
    render(<BrunoCollectionsPage />);
    expect(
      screen.getByText('Add Bruno Collection').getAttribute('href'),
    ).toBeNull();
  });

  it('limits the list to Bruno entities and starts on all', () => {
    render(<BrunoCollectionsPage />);
    expect(kindPicker).toHaveBeenCalledWith({
      initialFilter: 'bruno',
      hidden: true,
    });
    expect(userListPicker).toHaveBeenCalledWith({ initialFilter: 'all' });
  });

  it('titles the table with the user filter and count', () => {
    render(<BrunoCollectionsPage />);
    expect(screen.getByText('All Bruno Collections (4)')).toBeInTheDocument();
  });

  it('uses the selected user filter in the title', () => {
    entityList.filters = { user: { value: 'owned' } };
    entityList.totalItems = 1;
    render(<BrunoCollectionsPage />);
    expect(screen.getByText('Owned Bruno Collections (1)')).toBeInTheDocument();
  });

  it('omits the count while loading', () => {
    entityList.totalItemsLoading = true;
    render(<BrunoCollectionsPage />);
    expect(screen.getByText('All Bruno Collections')).toBeInTheDocument();
  });

  it('renders the version from entity metadata', () => {
    render(<BrunoCollectionsPage />);
    const { columns } = catalogTable.mock.calls[0][0];
    const versionColumn = columns.find((c: any) => c.title === 'Version');
    expect(
      versionColumn.render({
        entity: makeEntity('Bruno', { version: '3.1' }),
      }),
    ).toBe('3.1');
  });
});
