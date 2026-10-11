import { ReactNode } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import CreationReview, { CreationOutcome } from './CreationReview';

let mockDashboardLink: (() => string) | undefined;

jest.mock('@backstage/frontend-plugin-api', () => ({
  ...jest.requireActual('@backstage/frontend-plugin-api'),
  useRouteRef: () => mockDashboardLink,
}));

jest.mock('@backstage/core-components', () => ({
  Link: ({ to, children }: { to: string; children: ReactNode }) => (
    <a href={to}>{children}</a>
  ),
  LinkButton: ({ to, children }: { to: string; children: ReactNode }) => (
    <a href={to}>{children}</a>
  ),
}));

jest.mock('@backstage/plugin-catalog-react', () => ({
  EntityRefLink: ({
    entityRef,
    title,
  }: {
    entityRef: string;
    title: string;
  }) => <a href={`/catalog/${entityRef}`}>{title}</a>,
}));

const pullRequest = {
  provider: 'github',
  link: 'https://github.com/o/r/pull/7',
  number: 7,
  branch: 'bruno/add-orders-abcd1234',
  baseBranch: 'main',
  path: 'collections/Orders API/catalog-info.yaml',
  location:
    'https://github.com/o/r/blob/main/collections/Orders%20API/catalog-info.yaml',
  locationRegistered: true,
};

const entity = {
  name: 'orders',
  title: 'Orders',
  namespace: 'default' as const,
  entityRef: 'bruno:default/orders',
  url: 'https://github.com/o/r/tree/main/orders',
  refreshSeconds: 120,
};

const renderReview = (outcome: CreationOutcome) => {
  const onStartOver = jest.fn();
  render(<CreationReview outcome={outcome} onStartOver={onStartOver} />);
  return { onStartOver };
};

const prOutcome = (overrides = {}): CreationOutcome => ({
  kind: 'pullRequest',
  pullRequest: { ...pullRequest, ...overrides },
});

const dashboardLink = () =>
  screen.getByRole('link', { name: 'Go to Bruno Dashboard' });

describe('CreationReview', () => {
  beforeEach(() => {
    mockDashboardLink = () => '/bruno';
  });

  it('links to the pull request and the watched location', () => {
    renderReview(prOutcome());
    expect(
      screen.getByRole('link', { name: pullRequest.link }),
    ).toHaveAttribute('href', pullRequest.link);
    expect(
      screen.getByText(
        new RegExp(`Backstage is watching ${pullRequest.location}`),
      ),
    ).toBeInTheDocument();
  });

  it.each([
    [
      { locationError: 'catalog down' },
      /could not be registered \(catalog down\)\./,
    ],
    [{}, /could not be registered\. Register collections\/Orders API/],
  ])('explains an unregistered location %#', (extra, message) => {
    renderReview(prOutcome({ locationRegistered: false, ...extra }));
    expect(screen.getByText(message)).toBeInTheDocument();
  });

  it('links to the created entity and explains when it appears', () => {
    renderReview({ kind: 'entity', entity });
    expect(screen.getByRole('link', { name: 'Orders' })).toHaveAttribute(
      'href',
      '/catalog/bruno:default/orders',
    );
    expect(
      screen.getByText('It appears in the catalog within 120 seconds.'),
    ).toBeInTheDocument();
  });

  it('links to the Bruno dashboard', () => {
    renderReview(prOutcome());
    expect(dashboardLink()).toHaveAttribute('href', '/bruno');
  });

  it('falls back to the root without a dashboard route', () => {
    mockDashboardLink = undefined;
    renderReview(prOutcome());
    expect(dashboardLink()).toHaveAttribute('href', '/');
  });

  it('starts over', () => {
    const { onStartOver } = renderReview({ kind: 'entity', entity });
    fireEvent.click(screen.getByRole('button', { name: 'Start over' }));
    expect(onStartOver).toHaveBeenCalled();
  });
});
