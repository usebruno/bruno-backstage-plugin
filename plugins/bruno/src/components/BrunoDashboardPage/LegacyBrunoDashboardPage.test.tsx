import { screen } from '@testing-library/react';
import { renderInTestApp, TestApiProvider } from '@backstage/test-utils';
import { configApiRef } from '@backstage/frontend-plugin-api';
import { mockApis } from '@backstage/frontend-test-utils';
import { addBrunoEntityRouteRef } from '../../routes';
import LegacyBrunoDashboardPage from './LegacyBrunoDashboardPage';

jest.mock('@backstage/plugin-catalog', () => {
  const columns = jest.requireActual('@backstage/plugin-catalog').CatalogTable
    .columns;
  const CatalogTable = (props: any) => <h2>{props.title}</h2>;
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
    EntityKindPicker: () => null,
    UserListPicker: () => null,
    EntityOwnerPicker: () => null,
    EntityTagPicker: () => null,
    useEntityList: () => ({
      filters: {},
      totalItems: 4,
      totalItemsLoading: false,
      loading: false,
    }),
  };
});

describe('LegacyBrunoDashboardPage', () => {
  it('titles the page with the organization name', async () => {
    await renderInTestApp(
      <TestApiProvider
        apis={[
          [
            configApiRef,
            mockApis.config({ data: { organization: { name: 'Acme' } } }),
          ],
        ]}
      >
        <LegacyBrunoDashboardPage />
      </TestApiProvider>,
      { mountedRoutes: { '/bruno/add': addBrunoEntityRouteRef } },
    );
    expect(
      screen.getByRole('heading', { name: 'Acme Collection Explorer' }),
    ).toBeInTheDocument();
  });

  it('falls back to Backstage without an organization name', async () => {
    await renderInTestApp(<LegacyBrunoDashboardPage />, {
      mountedRoutes: { '/bruno/add': addBrunoEntityRouteRef },
    });
    expect(
      screen.getByRole('heading', { name: 'Backstage Collection Explorer' }),
    ).toBeInTheDocument();
  });

  it('links Add Bruno Collection to the add page', async () => {
    await renderInTestApp(<LegacyBrunoDashboardPage />, {
      mountedRoutes: { '/bruno/add': addBrunoEntityRouteRef },
    });
    expect(
      screen.getByRole('button', { name: 'Add Bruno Collection' }),
    ).toHaveAttribute('href', '/bruno/add');
  });
});
