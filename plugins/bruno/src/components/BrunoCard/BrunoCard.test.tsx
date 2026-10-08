import { render, screen } from '@testing-library/react';
import { EntityColumnConfig } from '@backstage/plugin-catalog-react/alpha';
import { entityRefLinkMock, makeEntity } from '../testUtils';
import BrunoCard from './BrunoCard';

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
jest.mock('./CollectionActions', () => ({ collection }: any) => (
  <span>actions for {collection.metadata.name}</span>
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
      'type',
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

  it('sorts names by metadata.name', () => {
    const name = column(renderCard().columnConfig, 'name');
    expect(
      name.sortValue?.(makeEntity('Bruno', { name: 'orders' }) as any),
    ).toBe('orders');
  });

  it('renders a link to the collection with bruno as the default kind', () => {
    const name = column(renderCard().columnConfig, 'name');
    render(name.cell(makeEntity('Bruno', { name: 'orders' }) as any));
    expect(screen.getByText('orders')).toHaveAttribute(
      'data-default-kind',
      'bruno',
    );
  });

  it('renders type, version and description with fallbacks', () => {
    const { columnConfig } = renderCard();
    const full = makeEntity(
      'Bruno',
      { version: '2.0', description: 'Orders API' },
      { type: 'bruno-collection' },
    ) as any;
    const empty = makeEntity('Bruno') as any;

    const text = (id: string, row: any) => {
      const { container, unmount } = render(column(columnConfig, id).cell(row));
      const value = container.textContent;
      unmount();
      return value;
    };

    expect(text('type', full)).toBe('bruno-collection');
    expect(text('version', full)).toBe('2.0');
    expect(text('description', full)).toBe('Orders API');
    expect(text('type', empty)).toBe('--');
    expect(text('version', empty)).toBe('');
    expect(text('description', empty)).toBe('--');
  });

  it('renders the collection actions for each row', () => {
    const actions = column(renderCard().columnConfig, 'actions');
    render(actions.cell(makeEntity('Bruno', { name: 'orders' }) as any));
    expect(screen.getByText('actions for orders')).toBeInTheDocument();
  });
});
