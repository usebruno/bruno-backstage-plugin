import { ReactNode } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import PullRequestCreated from './PullRequestCreated';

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

const opened = {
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

const renderCreated = (overrides = {}) => {
  const onStartOver = jest.fn();
  render(
    <PullRequestCreated
      pullRequest={{ ...opened, ...overrides }}
      onStartOver={onStartOver}
    />,
  );
  return { onStartOver };
};

describe('PullRequestCreated', () => {
  beforeEach(() => {
    mockDashboardLink = () => '/bruno';
  });

  it('links to the pull request and the watched location', () => {
    renderCreated();
    expect(screen.getByRole('link', { name: opened.link })).toHaveAttribute(
      'href',
      opened.link,
    );
    expect(
      screen.getByText(new RegExp(`Backstage is watching ${opened.location}`)),
    ).toBeInTheDocument();
  });

  it.each([
    [
      { locationError: 'catalog down' },
      /could not be registered \(catalog down\)\./,
    ],
    [{}, /could not be registered\. Register collections\/Orders API/],
  ])('explains an unregistered location %#', (extra, message) => {
    renderCreated({ locationRegistered: false, ...extra });
    expect(screen.getByText(message)).toBeInTheDocument();
  });

  it('links to the Bruno dashboard', () => {
    renderCreated();
    expect(
      screen.getByRole('link', { name: 'Go to Bruno Dashboard' }),
    ).toHaveAttribute('href', '/bruno');
  });

  it('falls back to the root without a dashboard route', () => {
    mockDashboardLink = undefined;
    renderCreated();
    expect(
      screen.getByRole('link', { name: 'Go to Bruno Dashboard' }),
    ).toHaveAttribute('href', '/');
  });

  it('starts over', () => {
    const { onStartOver } = renderCreated();
    fireEvent.click(screen.getByRole('button', { name: 'Start over' }));
    expect(onStartOver).toHaveBeenCalled();
  });
});
