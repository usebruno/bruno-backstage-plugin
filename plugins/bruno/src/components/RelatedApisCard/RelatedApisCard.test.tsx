import { render, screen } from '@testing-library/react';
import { EntityColumnConfig } from '@backstage/plugin-catalog-react/alpha';
import { entityRefLinkMock, makeEntity } from '../testUtils';
import RelatedApisCard from './RelatedApisCard';

const mockRelationCard = jest.fn();

jest.mock('@backstage/plugin-catalog-react/alpha', () =>
  jest
    .requireActual('../testUtils')
    .catalogReactAlphaMock((props: unknown) => mockRelationCard(props)),
);
jest.mock('@backstage/plugin-catalog-react', () => ({
  EntityRefLink: (props: any) => entityRefLinkMock(props),
}));
jest.mock('@backstage/ui', () => jest.requireActual('../testUtils').uiMock());

const renderCard = () => {
  render(<RelatedApisCard />);
  return mockRelationCard.mock.calls[0][0] as {
    relationType: string;
    entityKind: string;
    columnConfig: EntityColumnConfig[];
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

  it('does not allow sorting by owner', () => {
    expect(column(renderCard().columnConfig, 'owner').isSortable).toBe(false);
  });

  it('sorts names by metadata.name', () => {
    const name = column(renderCard().columnConfig, 'name');
    expect(name.sortValue?.(makeEntity('API', { name: 'orders' }) as any)).toBe(
      'orders',
    );
  });

  it('renders the entity link', () => {
    const name = column(renderCard().columnConfig, 'name');
    render(name.cell(makeEntity('API', { name: 'orders-api' }) as any));
    expect(screen.getByText('orders-api')).toBeInTheDocument();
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
    expect(text('type', empty)).toBe('--');
    expect(text('description', empty)).toBe('--');
  });
});
