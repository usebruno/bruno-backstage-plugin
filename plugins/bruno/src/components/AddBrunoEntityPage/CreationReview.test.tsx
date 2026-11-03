import { ReactNode } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import CreationReview, { CreationOutcome } from './CreationReview';

jest.mock('@backstage/frontend-plugin-api', () =>
  jest.requireActual('../testUtils').frontendPluginApiMock(),
);

jest.mock('@backstage/core-plugin-api', () => ({
  ...jest.requireActual('@backstage/core-plugin-api'),
  useRouteRef: () => () => '/bruno',
}));

jest.mock('@backstage/core-components', () => ({
  Link: ({ to, children }: { to: string; children: ReactNode }) => (
    <a href={to}>{children}</a>
  ),
  LinkButton: ({
    to,
    children,
    'data-testid': testId,
  }: {
    to: string;
    children: ReactNode;
    'data-testid'?: string;
  }) => (
    <a href={to} data-testid={testId}>
      {children}
    </a>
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
  link: 'https://github.com/o/r/pull/7',
  location: 'https://github.com/o/r/blob/main/catalog-info.yaml',
  locationRegistered: true,
};

const entity = {
  name: 'orders',
  title: 'Orders',
  namespace: 'default' as const,
  entityRef: 'bruno:default/orders',
  url: 'https://github.com/o/r/tree/main/orders',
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

const dashboardLink = () => screen.getByTestId('bruno-review-go-to-dashboard');

describe('CreationReview', () => {
  it('links to the pull request and the watched location', () => {
    renderReview(prOutcome());
    expect(
      within(screen.getByTestId('bruno-review-pull-request')).getByRole('link'),
    ).toHaveAttribute('href', pullRequest.link);
    expect(screen.getByTestId('bruno-review-location')).toHaveTextContent(
      `Backstage is watching ${pullRequest.location}`,
    );
  });

  it.each([
    [
      { locationError: 'catalog down' },
      /could not be registered \(catalog down\)\./,
    ],
    [
      {},
      /could not be registered\. Register https:\/\/github.com\/o\/r\/blob\/main\/catalog-info.yaml/,
    ],
  ])('explains an unregistered location %#', (extra, message) => {
    renderReview(prOutcome({ locationRegistered: false, ...extra }));
    expect(screen.getByTestId('bruno-review-location')).toHaveTextContent(
      message,
    );
  });

  it('links to the created entity and explains when it appears', () => {
    renderReview({ kind: 'entity', entity });
    const created = screen.getByTestId('bruno-review-entity-created');
    expect(created).toHaveTextContent('Orders');
    expect(within(created).getByRole('link')).toHaveAttribute(
      'href',
      '/catalog/bruno:default/orders',
    );
    expect(
      screen.getByTestId('bruno-review-entity-appears-soon'),
    ).toHaveTextContent('It appears in the catalog shortly.');
  });

  it('links to the Bruno dashboard', () => {
    renderReview(prOutcome());
    expect(dashboardLink()).toHaveAttribute('href', '/bruno');
  });

  it('starts over', () => {
    const { onStartOver } = renderReview({ kind: 'entity', entity });
    fireEvent.click(screen.getByTestId('bruno-review-start-over'));
    expect(onStartOver).toHaveBeenCalled();
  });
});
