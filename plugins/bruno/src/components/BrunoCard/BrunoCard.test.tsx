import { render, screen } from '@testing-library/react';
import { renderInTestApp } from '@backstage/test-utils';
import { EntityColumnConfig } from '@backstage/plugin-catalog-react/alpha';
import { entityRouteRef } from '@backstage/plugin-catalog-react';
import { makeEntity } from '../testUtils';
import BrunoCard from './BrunoCard';

const mockRelationCard = jest.fn();

jest.mock('@backstage/plugin-catalog-react/alpha', () =>
  jest
    .requireActual('../testUtils')
    .catalogReactAlphaMock((props: unknown) => mockRelationCard(props)),
);
jest.mock('@backstage/ui', () => jest.requireActual('../testUtils').uiMock());
jest.mock('./CollectionActions', () => ({ collection }: any) => (
  <span data-testid={`stub-actions-${collection.metadata.name}`} />
));

const renderCard = () => {
  render(<BrunoCard />);
  return mockRelationCard.mock.calls[0][0] as {
    title: string;
    relationType: string;
    entityKind: string;
    columnConfig: EntityColumnConfig[];
    emptyState: { message: string };
  };
};

const column = (columns: EntityColumnConfig[], id: string) =>
  columns.find(c => c.id === id)!;

describe('BrunoCard', () => {
  afterEach(() => mockRelationCard.mockClear());

  it('lists the Bruno entities this API has as parts', () => {
    const props = renderCard();
    expect(props.title).toBe('Bruno Collections');
    expect(props.relationType).toBe('hasPart');
    expect(props.entityKind).toBe('Bruno');
    expect(props.emptyState.message).toBe(
      'No Bruno collection documents this API yet.',
    );
  });

  it('renders the expected columns in order', () => {
    expect(renderCard().columnConfig.map(c => c.id)).toEqual([
      'name',
      'owner',
      'version',
      'description',
      'actions',
    ]);
  });

  it('only allows sorting by name', () => {
    const { columnConfig } = renderCard();
    expect(columnConfig.filter(c => c.isSortable).map(c => c.id)).toEqual([
      'name',
    ]);
    expect(column(columnConfig, 'owner').header).toBeUndefined();
  });

  it('sorts names by title when set and by name otherwise', () => {
    const name = column(renderCard().columnConfig, 'name');
    expect(
      name.sortValue?.(
        makeEntity('Bruno', { name: 'orders', title: 'Orders' }) as any,
      ),
    ).toBe('Orders');
    expect(
      name.sortValue?.(makeEntity('Bruno', { name: 'orders' }) as any),
    ).toBe('orders');
  });

  it('renders a link to the collection', async () => {
    const name = column(renderCard().columnConfig, 'name');
    await renderInTestApp(
      name.cell(makeEntity('Bruno', { name: 'orders' }) as any),
      { mountedRoutes: { '/catalog/:namespace/:kind/:name': entityRouteRef } },
    );
    expect(screen.getByRole('link', { name: 'orders' })).toHaveAttribute(
      'href',
      '/catalog/default/bruno/orders',
    );
  });

  it('renders the description with a fallback', () => {
    const description = column(renderCard().columnConfig, 'description');
    const text = (row: any) => {
      const { container, unmount } = render(description.cell(row));
      const value = container.textContent;
      unmount();
      return value;
    };

    expect(text(makeEntity('Bruno', { description: 'Orders API' }))).toBe(
      'Orders API',
    );
    expect(text(makeEntity('Bruno'))).toBe('');
  });

  it('renders the version with a fallback', () => {
    const versionColumn = column(renderCard().columnConfig, 'version');
    const text = (row: any) => {
      const { container, unmount } = render(versionColumn.cell(row));
      const value = container.textContent;
      unmount();
      return value;
    };

    expect(text(makeEntity('Bruno', { version: '2.0' }))).toBe('2.0');
    expect(text(makeEntity('Bruno'))).toBe('');
  });

  it('renders the collection actions for each row', () => {
    const actions = column(renderCard().columnConfig, 'actions');
    render(actions.cell(makeEntity('Bruno', { name: 'orders' }) as any));
    expect(screen.getByTestId('stub-actions-orders')).toBeInTheDocument();
  });
});
