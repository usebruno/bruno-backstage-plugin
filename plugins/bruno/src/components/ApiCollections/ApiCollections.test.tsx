import { fireEvent, render, screen } from '@testing-library/react';
import ApiCollections from './ApiCollections';

let mockRelated: { loading: boolean; entities?: any[]; error?: Error };
const mockUseRelatedEntities = jest.fn(
  (_entity: any, _filter: any) => mockRelated,
);

jest.mock('@backstage/frontend-plugin-api', () =>
  jest.requireActual('../testUtils').frontendPluginApiMock(),
);
jest.mock('@backstage/plugin-catalog-react', () => ({
  useEntity: () => ({
    entity: { apiVersion: 'v1', kind: 'API', metadata: { name: 'orders' } },
  }),
  useRelatedEntities: (entity: any, filter: any) =>
    mockUseRelatedEntities(entity, filter),
}));
jest.mock('@backstage/core-components', () => ({
  ...jest.requireActual('@backstage/core-components'),
  Progress: () => <span>loading</span>,
  EmptyState: ({ title, description }: any) => (
    <div>
      {title}: {description}
    </div>
  ),
  WarningPanel: ({ title, message }: any) => (
    <div>
      {title}: {message}
    </div>
  ),
}));
jest.mock('../CollectionView', () => ({
  __esModule: true,
  default: ({ entity, parentEntity, fullScreen, onFullScreenChange }: any) => (
    <div>
      collection {entity.metadata.name} from {parentEntity.metadata.name}
      {fullScreen && (
        <button onClick={() => onFullScreenChange(false)}>
          close {entity.metadata.name}
        </button>
      )}
    </div>
  ),
}));
jest.mock('../CollectionView/FullScreenButton', () => ({
  __esModule: true,
  default: ({ onClick }: any) => <button onClick={onClick}>full screen</button>,
}));

const bruno = (name: string, title?: string, definition = true) => ({
  apiVersion: 'usebruno.com/v1alpha1',
  kind: 'Bruno',
  metadata: { name, namespace: 'default', title },
  spec: {
    type: 'collection',
    ...(definition ? { definition: 'opencollection: 1.0.0\n' } : {}),
  },
});

describe('ApiCollections', () => {
  it('looks up the Bruno collections that are part of the API', () => {
    mockRelated = { loading: true };

    render(<ApiCollections />);

    expect(screen.getByText('loading')).toBeInTheDocument();
    expect(mockUseRelatedEntities).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'API' }),
      { type: 'hasPart', kind: 'Bruno' },
    );
  });

  it('shows an error when the collections cannot be loaded', () => {
    mockRelated = { loading: false, error: new Error('catalog down') };

    render(<ApiCollections />);

    expect(
      screen.getByText(
        'Could not load the Bruno collections for this API: catalog down',
      ),
    ).toBeInTheDocument();
  });

  it('shows an empty state when no collection is linked', () => {
    mockRelated = { loading: false, entities: [] };

    render(<ApiCollections />);

    expect(screen.getByText(/No Bruno collections yet/)).toBeInTheDocument();
  });

  it('renders a single collection without tabs', () => {
    mockRelated = { loading: false, entities: [bruno('payments')] };

    render(<ApiCollections />);

    expect(
      screen.getByText('collection payments from orders'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
  });

  it('renders a tab per collection with the first one selected', () => {
    mockRelated = {
      loading: false,
      entities: [bruno('payments', 'Payments'), bruno('refunds')],
    };

    render(<ApiCollections />);

    const tabs = screen.getAllByRole('tab');
    expect(tabs.map(tab => tab.textContent)).toEqual(['Payments', 'refunds']);
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
    expect(
      screen.getByText('collection payments from orders'),
    ).toBeInTheDocument();

    fireEvent.click(tabs[1]);

    expect(
      screen.getByText('collection refunds from orders'),
    ).toBeInTheDocument();

    const fallback = screen
      .getByText('full screen')
      .closest('[data-bruno-tab-action-content]')!.parentElement!;
    expect(fallback.parentElement).toContainElement(
      screen.getByRole('tablist'),
    );
    expect(document.querySelector('[data-bruno-tab-actions]')).toBeNull();

    fireEvent.click(screen.getByText('full screen'));

    expect(screen.getByText('close refunds')).toBeInTheDocument();
    expect(screen.queryByText('close payments')).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('close refunds'));

    expect(screen.queryByText('close refunds')).not.toBeInTheDocument();
  });

  it('hides the full screen button when the selected collection has no definition', () => {
    mockRelated = {
      loading: false,
      entities: [bruno('payments', undefined, false), bruno('refunds')],
    };

    render(<ApiCollections />);

    expect(screen.queryByText('full screen')).not.toBeInTheDocument();
  });

  it('moves the full screen button to the entity tab row when there is one', () => {
    mockRelated = {
      loading: false,
      entities: [bruno('payments'), bruno('refunds')],
    };
    const main = document.createElement('main');
    const row = document.createElement('div');
    row.className = 'bui-HeaderTabsWrapper';
    row.appendChild(document.createElement('nav'));
    const content = document.createElement('div');
    main.append(row, content);
    document.body.appendChild(main);

    render(<ApiCollections />, { container: content });

    expect(row.querySelector('[data-bruno-tab-actions]')).toContainElement(
      screen.getByText('full screen'),
    );
    expect(content).not.toContainElement(screen.getByText('full screen'));

    fireEvent.click(screen.getByText('full screen'));
    expect(screen.getByText('close payments')).toBeInTheDocument();
    main.remove();
  });

  it('makes the tab row button inert while its collection is full screen', () => {
    mockRelated = {
      loading: false,
      entities: [bruno('payments'), bruno('refunds')],
    };
    const main = document.createElement('main');
    const row = document.createElement('div');
    row.className = 'bui-HeaderTabsWrapper';
    const content = document.createElement('div');
    main.append(row, content);
    document.body.appendChild(main);

    render(<ApiCollections />, { container: content });
    fireEvent.click(screen.getByText('full screen'));

    expect(row.querySelector('[data-bruno-tab-actions]')).toHaveAttribute(
      'inert',
    );
    main.remove();
  });
});
