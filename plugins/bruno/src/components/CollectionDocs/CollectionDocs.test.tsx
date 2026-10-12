import { render, screen } from '@testing-library/react';
import CollectionDocs from './CollectionDocs';

const mockGetDocsUrl = jest.fn();
const mockBrunoApi = { getDocsUrl: mockGetDocsUrl };
let mockEntity: any;

jest.mock('@backstage/frontend-plugin-api', () => ({
  ...jest.requireActual('@backstage/frontend-plugin-api'),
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
  spec: { type: 'bruno-collection', ...spec },
});

describe('CollectionDocs', () => {
  beforeEach(() => mockGetDocsUrl.mockReset());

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
