import { fireEvent, render, screen } from '@testing-library/react';
import CollectionDocs from './ApiDocs';

const mockGetDocsUrl = jest.fn();
const mockBrunoApi = { getDocsUrl: mockGetDocsUrl };
let mockEntity: any;
let mockPaletteType = 'light';

jest.mock('@material-ui/core/styles', () => ({
  ...jest.requireActual('@material-ui/core/styles'),
  useTheme: () => ({ palette: { type: mockPaletteType } }),
}));

jest.mock('@backstage/frontend-plugin-api', () => ({
  ...jest.requireActual('../testUtils').frontendPluginApiMock(),
  useApi: () => mockBrunoApi,
}));
jest.mock('@backstage/plugin-catalog-react', () => ({
  useEntity: () => ({ entity: mockEntity }),
}));
jest.mock('@backstage/plugin-auth-react', () => ({
  CookieAuthRefreshProvider: ({ pluginId, children }: any) => (
    <div data-testid={`cookie-${pluginId}`}>{children}</div>
  ),
}));
jest.mock('@backstage/core-components', () => ({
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

describe('CollectionDocs', () => {
  beforeEach(() => {
    mockGetDocsUrl.mockReset();
    mockPaletteType = 'light';
  });

  it('frames the backend docs page inside a cookie session', async () => {
    mockEntity = bruno({ definition: 'opencollection: 1.0.0\n' });
    mockGetDocsUrl.mockResolvedValue(
      'http://backend/api/bruno/entities/team-a/payments/docs?theme=light',
    );

    render(<CollectionDocs />);

    const frame = await screen.findByTitle('Collection Docs');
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

    const { rerender } = render(<CollectionDocs />);
    const frame = (await screen.findByTitle(
      'Collection Docs',
    )) as HTMLIFrameElement;
    const postMessage = jest.spyOn(frame.contentWindow!, 'postMessage');
    fireEvent.load(frame);

    expect(postMessage).toHaveBeenLastCalledWith(
      { type: 'bruno:theme', mode: 'light' },
      'http://backend',
    );

    mockPaletteType = 'dark';
    rerender(<CollectionDocs />);

    expect(postMessage).toHaveBeenLastCalledWith(
      { type: 'bruno:theme', mode: 'dark' },
      'http://backend',
    );
    expect(mockGetDocsUrl).toHaveBeenCalledTimes(1);
  });

  it('shows an error when the docs url cannot be resolved', async () => {
    mockEntity = bruno({ definition: 'opencollection: 1.0.0\n' });
    mockGetDocsUrl.mockRejectedValue(new Error('discovery failed'));

    render(<CollectionDocs />);

    expect(
      await screen.findByText(
        'Could not load the collection docs: discovery failed',
      ),
    ).toBeInTheDocument();
  });

  it('explains docs that are not generated yet', () => {
    mockEntity = bruno({});

    render(<CollectionDocs />);

    expect(screen.getByText(/No collection docs yet/)).toBeInTheDocument();
    expect(mockGetDocsUrl).not.toHaveBeenCalled();
  });

  it('explains docs that failed to generate', () => {
    mockEntity = bruno({}, { 'usebruno.com/definition-omitted': 'error' });

    render(<CollectionDocs />);

    expect(
      screen.getByText(/Collection docs could not be generated/),
    ).toBeInTheDocument();
  });
});
