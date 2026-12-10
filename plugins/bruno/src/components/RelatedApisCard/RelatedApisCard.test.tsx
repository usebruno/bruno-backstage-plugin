import { render, screen } from '@testing-library/react';
import { renderInTestApp } from '@backstage/test-utils';
import { EntityColumnConfig } from '@backstage/plugin-catalog-react/alpha';
import { entityRouteRef } from '@backstage/plugin-catalog-react';
import { makeEntity } from '../testUtils';
import RelatedApisCard from './RelatedApisCard';

const mockRelationCard = jest.fn();

jest.mock('@backstage/plugin-catalog-react/alpha', () =>
  jest
    .requireActual('../testUtils')
    .catalogReactAlphaMock((props: unknown) => mockRelationCard(props)),
);
jest.mock('@backstage/ui', () => jest.requireActual('../testUtils').uiMock());

const renderCard = () => {
  render(<RelatedApisCard />);
  return mockRelationCard.mock.calls[0][0] as {
    relationType: string;
    entityKind: string;
    columnConfig: EntityColumnConfig[];
    emptyState: { message: string };
  };
};

const column = (columns: EntityColumnConfig[], id: string) =>
  columns.find(c => c.id === id)!;

describe('RelatedApisCard', () => {
  afterEach(() => mockRelationCard.mockClear());

  it('lists the APIs this collection is part of', () => {
    const props = renderCard();
    expect(props.relationType).toBe('partOf');
    expect(props.entityKind).toBe('API');
    expect(props.emptyState.message).toBe(
      'This collection is not part of any API yet.',
    );
  });

  it('renders the expected columns in order', () => {
    expect(renderCard().columnConfig.map(c => c.id)).toEqual([
      'name',
      'owner',
      'type',
      'lifecycle',
      'description',
    ]);
  });

  it('only allows sorting by name and lifecycle', () => {
    const { columnConfig } = renderCard();
    expect(columnConfig.filter(c => c.isSortable).map(c => c.id)).toEqual([
      'name',
      'lifecycle',
    ]);
    expect(column(columnConfig, 'owner').header).toBeUndefined();
  });

  it('sorts names by title when set and by name otherwise', () => {
    const name = column(renderCard().columnConfig, 'name');
    expect(
      name.sortValue?.(
        makeEntity('API', { name: 'orders-api', title: 'Orders API' }) as any,
      ),
    ).toBe('Orders API');
    expect(
      name.sortValue?.(makeEntity('API', { name: 'orders-api' }) as any),
    ).toBe('orders-api');
  });

  it('labels an untitled API by its name without the kind', async () => {
    const name = column(renderCard().columnConfig, 'name');
    await renderInTestApp(
      name.cell(makeEntity('API', { name: 'orders-api' }) as any),
      { mountedRoutes: { '/catalog/:namespace/:kind/:name': entityRouteRef } },
    );
    expect(screen.getByRole('link', { name: 'orders-api' })).toHaveAttribute(
      'href',
      '/catalog/default/api/orders-api',
    );
    expect(screen.queryByText('api:orders-api')).not.toBeInTheDocument();
  });

  it('renders type and description with fallbacks', () => {
    const { columnConfig } = renderCard();
    const text = (id: string, row: any) => {
      const { container, unmount } = render(column(columnConfig, id).cell(row));
      const value = container.textContent;
      unmount();
      return value;
    };
    const full = makeEntity(
      'API',
      { description: 'Orders' },
      { type: 'openapi' },
    ) as any;
    const empty = makeEntity('API') as any;

    expect(text('type', full)).toBe('openapi');
    expect(text('description', full)).toBe('Orders');
    expect(text('type', empty)).toBe('');
    expect(text('description', empty)).toBe('');
  });
});
