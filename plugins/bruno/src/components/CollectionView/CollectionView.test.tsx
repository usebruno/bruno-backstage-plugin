import { ReactNode } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import CollectionView from './CollectionView';

const BrowserControls = () => {
  const navigate = useNavigate();
  const location = useLocation();
  return (
    <>
      <button onClick={() => navigate(-1)}>browser back</button>
      <span data-testid="location">{`${location.pathname}${location.search}`}</span>
    </>
  );
};

const renderCollection = (
  ui: ReactNode,
  initialEntry = '/catalog/team-a/bruno/payments',
) =>
  render(ui, {
    wrapper: ({ children }) => (
      <MemoryRouter initialEntries={[initialEntry]}>
        {children}
        <BrowserControls />
      </MemoryRouter>
    ),
  });

const mockGetDocsUrl = jest.fn();
const mockBrunoApi = { getDocsUrl: mockGetDocsUrl };
let mockEntity: any;
let mockPaletteType = 'light';
let mockPinState: { isPinned: boolean; toggleSidebarPinState: jest.Mock };

jest.mock('@material-ui/core/styles', () => ({
  ...jest.requireActual('@material-ui/core/styles'),
  useTheme: () => ({
    palette: { type: mockPaletteType },
    spacing: (n: number) => n * 8,
  }),
}));

jest.mock('@backstage/frontend-plugin-api', () => ({
  ...jest.requireActual('../testUtils').frontendPluginApiMock(),
  useApi: () => mockBrunoApi,
}));
jest.mock('@backstage/plugin-catalog-react', () => ({
  useEntityRefLink: () => (entity: any) =>
    `/catalog/${entity.metadata.namespace}/${entity.kind.toLowerCase()}/${
      entity.metadata.name
    }`,
  useEntityPresentation: (entity: any) => ({
    Icon: () => <svg data-testid={`kind-icon-${entity.kind}`} />,
  }),
}));
jest.mock('../BrunoLogo', () => ({
  BrunoKindIcon: () => <svg data-testid="bruno-icon" />,
}));
jest.mock('@backstage/ui', () => ({
  Box: ({ children, className }: any) => (
    <span className={className}>{children}</span>
  ),
  Link: ({ href, children }: any) => <a href={href}>{children}</a>,
}));
jest.mock('@backstage/plugin-auth-react', () => ({
  CookieAuthRefreshProvider: ({ pluginId, children }: any) => (
    <div data-testid={`cookie-${pluginId}`}>{children}</div>
  ),
}));
jest.mock('@backstage/core-components', () => ({
  ...jest.requireActual('@backstage/core-components'),
  useSidebarPinState: () => mockPinState,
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

const bruno = (spec: object, annotations: Record<string, string> = {}) => ({
  apiVersion: 'usebruno.com/v1alpha1',
  kind: 'Bruno',
  metadata: { name: 'payments', namespace: 'team-a', annotations },
  spec: { type: 'collection', ...spec },
});

describe('CollectionView', () => {
  beforeEach(() => {
    mockGetDocsUrl.mockReset();
    mockPaletteType = 'light';
    window.sessionStorage.clear();
    mockPinState = {
      isPinned: true,
      toggleSidebarPinState: jest.fn(() => {
        mockPinState = { ...mockPinState, isPinned: !mockPinState.isPinned };
      }),
    };
  });

  it('frames the backend collection page inside a cookie session', async () => {
    mockEntity = bruno({ definition: 'opencollection: 1.0.0\n' });
    mockGetDocsUrl.mockResolvedValue(
      'http://backend/api/bruno/entities/team-a/payments/docs?theme=light',
    );

    renderCollection(<CollectionView entity={mockEntity} />);

    const frame = await screen.findByTestId('bruno-collection-frame');
    expect(frame).toHaveAttribute(
      'src',
      'http://backend/api/bruno/entities/team-a/payments/docs?theme=light',
    );
    expect(screen.getByTestId('cookie-bruno')).toContainElement(frame);
    expect(mockGetDocsUrl).toHaveBeenCalledWith('team-a', 'payments', 'light');
  });

  it('posts theme changes to the loaded frame without reloading it', async () => {
    mockEntity = bruno({ definition: 'opencollection: 1.0.0\n' });
    mockGetDocsUrl.mockResolvedValue(
      'http://backend/api/bruno/entities/team-a/payments/docs?theme=light',
    );

    const { rerender } = renderCollection(
      <CollectionView entity={mockEntity} />,
    );
    const frame = (await screen.findByTestId(
      'bruno-collection-frame',
    )) as HTMLIFrameElement;
    const postMessage = jest.spyOn(frame.contentWindow!, 'postMessage');
    fireEvent.load(frame);

    expect(postMessage).toHaveBeenLastCalledWith(
      { type: 'bruno:theme', mode: 'light' },
      'http://backend',
    );

    mockPaletteType = 'dark';
    rerender(<CollectionView entity={mockEntity} />);

    expect(postMessage).toHaveBeenLastCalledWith(
      { type: 'bruno:theme', mode: 'dark' },
      'http://backend',
    );
    expect(mockGetDocsUrl).toHaveBeenCalledTimes(1);
  });

  it('expands the loaded frame to full screen without reloading it', async () => {
    mockEntity = bruno({ definition: 'opencollection: 1.0.0\n' });
    mockGetDocsUrl.mockResolvedValue(
      'http://backend/api/bruno/entities/team-a/payments/docs?theme=light',
    );

    renderCollection(<CollectionView entity={mockEntity} />);
    const frame = await screen.findByTestId('bruno-collection-frame');

    fireEvent.click(screen.getByTestId('bruno-collection-full-screen-open'));

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('payments');
    expect(dialog).toContainElement(frame);
    expect(screen.getAllByTestId('bruno-collection-frame')).toEqual([frame]);
    expect(mockGetDocsUrl).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTestId('bruno-collection-full-screen-close'));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByTestId('bruno-collection-frame')).toBe(frame);
  });

  it('leaves full screen on escape', async () => {
    mockEntity = bruno({ definition: 'opencollection: 1.0.0\n' });
    mockGetDocsUrl.mockResolvedValue(
      'http://backend/api/bruno/entities/team-a/payments/docs?theme=light',
    );

    renderCollection(<CollectionView entity={mockEntity} />);
    await screen.findByTestId('bruno-collection-frame');

    fireEvent.click(screen.getByTestId('bruno-collection-full-screen-open'));
    expect(document.body.style.overflow).toBe('hidden');

    fireEvent.keyDown(window, { key: 'Escape' });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe('');
  });

  it('links only the collection in the full screen header', async () => {
    mockEntity = bruno({ definition: 'opencollection: 1.0.0\n' });
    mockGetDocsUrl.mockResolvedValue('http://backend/docs');

    renderCollection(<CollectionView entity={mockEntity} />);
    await screen.findByTestId('bruno-collection-frame');
    fireEvent.click(screen.getByTestId('bruno-collection-full-screen-open'));

    const links = screen.getAllByRole('link');
    expect(links.map(link => link.getAttribute('href'))).toEqual([
      '/catalog/team-a/bruno/payments',
    ]);
    expect(screen.getByTestId('bruno-icon')).toBeInTheDocument();
    expect(screen.queryByTestId('kind-icon-API')).not.toBeInTheDocument();
  });

  it('links the API and the collection when opened from an API', async () => {
    mockEntity = bruno({ definition: 'opencollection: 1.0.0\n' });
    mockGetDocsUrl.mockResolvedValue('http://backend/docs');
    const api = {
      apiVersion: 'backstage.io/v1alpha1',
      kind: 'API',
      metadata: { name: 'orders', namespace: 'team-a', title: 'Orders API' },
    };

    renderCollection(<CollectionView entity={mockEntity} parentEntity={api} />);
    await screen.findByTestId('bruno-collection-frame');
    fireEvent.click(screen.getByTestId('bruno-collection-full-screen-open'));

    const links = screen.getAllByRole('link');
    expect(
      links.map(link => [link.textContent, link.getAttribute('href')]),
    ).toEqual([
      ['Orders API', '/catalog/team-a/api/orders'],
      ['payments', '/catalog/team-a/bruno/payments'],
    ]);
    const items = screen.getAllByRole('listitem');
    expect(items[0]).toContainElement(screen.getByTestId('kind-icon-API'));
    expect(items[items.length - 1]).toContainElement(
      screen.getByTestId('bruno-icon'),
    );
  });

  it('covers only the content area next to the sidebar', async () => {
    mockEntity = bruno({ definition: 'opencollection: 1.0.0\n' });
    mockGetDocsUrl.mockResolvedValue('http://backend/docs');
    Object.defineProperty(document.documentElement, 'clientWidth', {
      configurable: true,
      value: 1200,
    });

    renderCollection(
      <main>
        <CollectionView entity={mockEntity} />
      </main>,
    );
    await screen.findByTestId('bruno-collection-frame');
    const main = document.querySelector('main')!;
    jest
      .spyOn(main, 'getBoundingClientRect')
      .mockReturnValue({ left: 72, right: 1000 } as DOMRect);

    fireEvent.click(screen.getByTestId('bruno-collection-full-screen-open'));

    expect(screen.getByRole('dialog')).toHaveStyle({
      left: '72px',
      right: '200px',
    });
  });

  it('unpins the sidebar in full screen and pins it again on close', async () => {
    mockEntity = bruno({ definition: 'opencollection: 1.0.0\n' });
    mockGetDocsUrl.mockResolvedValue('http://backend/docs');

    const { rerender } = renderCollection(
      <CollectionView entity={mockEntity} />,
    );
    await screen.findByTestId('bruno-collection-frame');

    fireEvent.click(screen.getByTestId('bruno-collection-full-screen-open'));
    expect(mockPinState.isPinned).toBe(false);

    rerender(<CollectionView entity={mockEntity} />);
    fireEvent.click(screen.getByTestId('bruno-collection-full-screen-close'));

    expect(mockPinState.isPinned).toBe(true);
    expect(mockPinState.toggleSidebarPinState).toHaveBeenCalledTimes(2);
  });

  it('leaves an unpinned sidebar alone', async () => {
    mockEntity = bruno({ definition: 'opencollection: 1.0.0\n' });
    mockGetDocsUrl.mockResolvedValue('http://backend/docs');
    mockPinState.isPinned = false;

    renderCollection(<CollectionView entity={mockEntity} />);
    await screen.findByTestId('bruno-collection-frame');

    fireEvent.click(screen.getByTestId('bruno-collection-full-screen-open'));
    fireEvent.click(screen.getByTestId('bruno-collection-full-screen-close'));

    expect(mockPinState.toggleSidebarPinState).not.toHaveBeenCalled();
  });

  it('opens and closes full screen without changing the url', async () => {
    mockEntity = bruno({ definition: 'opencollection: 1.0.0\n' });
    mockGetDocsUrl.mockResolvedValue('http://backend/docs');

    renderCollection(<CollectionView entity={mockEntity} />);
    const frame = await screen.findByTestId('bruno-collection-frame');

    fireEvent.click(screen.getByTestId('bruno-collection-full-screen-open'));

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(
      /^\/catalog\/team-a\/bruno\/payments$/,
    );

    fireEvent.click(screen.getByLabelText('Close full screen'));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(
      /^\/catalog\/team-a\/bruno\/payments$/,
    );
    expect(screen.getByTestId('bruno-collection-frame')).toBe(frame);
  });

  it('moves focus into full screen and back to the trigger', async () => {
    mockEntity = bruno({ definition: 'opencollection: 1.0.0\n' });
    mockGetDocsUrl.mockResolvedValue('http://backend/docs');

    renderCollection(<CollectionView entity={mockEntity} />);
    await screen.findByTestId('bruno-collection-frame');
    const trigger = screen.getByTestId('bruno-collection-full-screen-open');
    expect(trigger).toHaveAttribute('aria-label', 'View full screen');
    trigger.focus();

    fireEvent.click(trigger);
    expect(
      screen.getByTestId('bruno-collection-full-screen-close'),
    ).toHaveAttribute('aria-label', 'Close full screen');
    expect(screen.getByRole('dialog')).toHaveFocus();
    expect(screen.getByRole('dialog')).not.toHaveAttribute('aria-modal');

    fireEvent.click(screen.getByTestId('bruno-collection-full-screen-close'));
    expect(
      screen.getByTestId('bruno-collection-full-screen-open'),
    ).toHaveFocus();
  });

  const pageWith = (row: HTMLElement) => {
    const main = document.createElement('main');
    const content = document.createElement('div');
    main.append(row, content);
    document.body.appendChild(main);
    return { main, content };
  };

  const renderInPage = async (row: HTMLElement) => {
    const page = pageWith(row);
    render(
      <MemoryRouter initialEntries={['/catalog/team-a/bruno/payments']}>
        <CollectionView entity={mockEntity} />
      </MemoryRouter>,
      { container: page.content },
    );
    await screen.findByTestId('bruno-collection-frame');
    return page;
  };

  it('places the full screen button in the new frontend tab row', async () => {
    mockEntity = bruno({ definition: 'opencollection: 1.0.0\n' });
    mockGetDocsUrl.mockResolvedValue('http://backend/docs');
    const row = document.createElement('div');
    row.className = 'bui-HeaderTabsWrapper';
    row.appendChild(document.createElement('nav'));

    const { main } = await renderInPage(row);

    const host = row.querySelector('[data-bruno-tab-actions]');
    const trigger = screen.getByTestId('bruno-collection-full-screen-open');
    expect(host).toContainElement(trigger);

    trigger.focus();
    fireEvent.click(trigger);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(host).toHaveAttribute('inert');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(host).not.toHaveAttribute('inert');
    expect(host).toContainElement(
      screen.getByTestId('bruno-collection-full-screen-open'),
    );
    expect(
      screen.getByTestId('bruno-collection-full-screen-open'),
    ).toHaveFocus();
    main.remove();
  });

  it('places the full screen button beside the legacy entity tabs', async () => {
    mockEntity = bruno({ definition: 'opencollection: 1.0.0\n' });
    mockGetDocsUrl.mockResolvedValue('http://backend/docs');
    const row = document.createElement('div');
    const tabs = document.createElement('div');
    tabs.className = 'MuiTabs-root';
    const tablist = document.createElement('div');
    tablist.setAttribute('role', 'tablist');
    tabs.appendChild(tablist);
    row.appendChild(tabs);
    Object.defineProperty(row, 'clientWidth', {
      configurable: true,
      value: 1000,
    });

    const { main } = await renderInPage(row);

    expect(row.querySelector('[data-bruno-tab-actions]')).toContainElement(
      screen.getByTestId('bruno-collection-full-screen-open'),
    );

    fireEvent.click(screen.getByTestId('bruno-collection-full-screen-open'));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    main.remove();
  });

  it('hides the full screen button when asked to', async () => {
    mockEntity = bruno({ definition: 'opencollection: 1.0.0\n' });
    mockGetDocsUrl.mockResolvedValue('http://backend/docs');

    renderCollection(
      <CollectionView entity={mockEntity} showFullScreenButton={false} />,
    );
    await screen.findByTestId('bruno-collection-frame');

    expect(
      screen.queryByTestId('bruno-collection-full-screen-open'),
    ).not.toBeInTheDocument();
  });

  it('shows an error when the collection url cannot be resolved', async () => {
    mockEntity = bruno({ definition: 'opencollection: 1.0.0\n' });
    mockGetDocsUrl.mockRejectedValue(new Error('discovery failed'));

    renderCollection(<CollectionView entity={mockEntity} />);

    expect(
      await screen.findByText(
        'Could not load the collection: discovery failed',
      ),
    ).toBeInTheDocument();
  });

  it('explains a collection that is not generated yet', () => {
    mockEntity = bruno({});

    renderCollection(<CollectionView entity={mockEntity} />);

    expect(
      screen.getByText(/Collection not available yet/),
    ).toBeInTheDocument();
    expect(mockGetDocsUrl).not.toHaveBeenCalled();
  });

  it('explains a collection that failed to generate', () => {
    mockEntity = bruno({}, { 'usebruno.com/definition-omitted': 'error' });

    renderCollection(<CollectionView entity={mockEntity} />);

    expect(
      screen.getByText(/Collection could not be generated/),
    ).toBeInTheDocument();
  });
});
