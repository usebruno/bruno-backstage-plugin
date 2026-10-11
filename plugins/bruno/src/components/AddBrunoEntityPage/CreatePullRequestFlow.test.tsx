import { act, fireEvent, render, screen } from '@testing-library/react';
import { Entity } from '@backstage/catalog-model';
import { ResponseError } from '@backstage/errors';
import { CollectionDetails } from '../../hooks/useCollectionDetails';
import CreatePullRequestFlow from './CreatePullRequestFlow';

const mockCreatePullRequest = jest.fn();
const mockGetCredentials = jest.fn();

jest.mock('@backstage/frontend-plugin-api', () => ({
  ...jest.requireActual('@backstage/frontend-plugin-api'),
  useApi: (ref: { id: string }) =>
    ref.id === 'plugin.bruno.service'
      ? { createPullRequest: mockCreatePullRequest }
      : { getCredentials: mockGetCredentials },
}));

jest.mock('@backstage/integration-react', () => ({
  scmAuthApiRef: { id: 'scm-auth' },
}));

jest.mock('@backstage/core-components', () => ({
  CodeSnippet: ({ text }: { text: string }) => <pre>{text}</pre>,
  Link: ({ to, children }: { to: string; children: string }) => (
    <a href={to}>{children}</a>
  ),
}));

const COLLECTION_URL =
  'https://github.com/o/r/tree/main/collections/Orders%20API';

const entity = (kind: string, name: string): Entity => ({
  apiVersion: 'backstage.io/v1alpha1',
  kind,
  metadata: { name },
});

const details: CollectionDetails = {
  name: 'orders',
  title: 'Orders',
  owner: entity('Group', 'team'),
  partOf: [entity('API', 'orders-api')],
};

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

const renderFlow = (overrides: Partial<CollectionDetails> = {}) => {
  const onBack = jest.fn();
  render(
    <CreatePullRequestFlow
      collectionUrl={COLLECTION_URL}
      collectionDetails={{ ...details, ...overrides }}
      onBack={onBack}
    />,
  );
  return { onBack };
};

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const field = (label: RegExp) => screen.getByLabelText(label);

const submit = async () => {
  await act(async () => {
    fireEvent.click(button('Create pull request'));
  });
};

describe('CreatePullRequestFlow', () => {
  beforeEach(() => {
    mockCreatePullRequest.mockReset();
    mockGetCredentials.mockReset();
    mockGetCredentials.mockResolvedValue({ token: 'secret', headers: {} });
  });

  it('previews the descriptor at the collection folder', () => {
    renderFlow();
    expect(
      screen.getByText(
        'https://github.com/o/r/collections/Orders API/catalog-info.yaml',
      ),
    ).toBeInTheDocument();
    const yaml = screen.getByText(/apiVersion: usebruno.com\/v1alpha1/);
    expect(yaml).toHaveTextContent('owner: group:default/team');
    expect(yaml).toHaveTextContent('- api:default/orders-api');
  });

  it('omits the owner from the descriptor when none is set', () => {
    renderFlow({ owner: null });
    expect(screen.getByText(/apiVersion/)).not.toHaveTextContent('owner:');
  });

  it('opens the pull request with the user token', async () => {
    mockCreatePullRequest.mockResolvedValue(opened);
    renderFlow();
    fireEvent.change(field(/Pull request title/), {
      target: { value: ' Add orders ' },
    });
    fireEvent.change(field(/Pull request body/), {
      target: { value: 'Please review' },
    });
    await submit();
    expect(mockGetCredentials).toHaveBeenCalledWith({
      url: 'https://github.com/o/r',
      additionalScope: { repoWrite: true },
    });
    expect(mockCreatePullRequest).toHaveBeenCalledWith({
      collectionUrl: COLLECTION_URL,
      token: 'secret',
      name: 'orders',
      title: 'Orders',
      owner: 'group:default/team',
      partOf: ['api:default/orders-api'],
      filename: 'catalog-info.yaml',
      pullRequest: { title: 'Add orders', description: 'Please review' },
    });
    expect(screen.getByRole('link', { name: opened.link })).toHaveAttribute(
      'href',
      opened.link,
    );
    expect(
      screen.getByText(new RegExp(`Backstage is watching ${opened.location}`)),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Create pull request' }),
    ).toBeNull();
    expect(field(/File name/)).toBeDisabled();
  });

  it.each([
    [
      { locationError: 'catalog down' },
      /could not be registered \(catalog down\)\./,
    ],
    [{}, /could not be registered\. Register collections\/Orders API/],
  ])('explains an unregistered location %#', async (extra, message) => {
    mockCreatePullRequest.mockResolvedValue({
      ...opened,
      locationRegistered: false,
      ...extra,
    });
    renderFlow();
    await submit();
    expect(screen.getByText(message)).toBeInTheDocument();
  });

  it('shows the backend message of a failed request', async () => {
    mockCreatePullRequest.mockRejectedValue(
      await ResponseError.fromResponse(
        new Response(
          JSON.stringify({
            error: { name: 'ConflictError', message: 'file already exists' },
            request: { method: 'POST', url: '/' },
            response: { statusCode: 409 },
          }),
          {
            status: 409,
            statusText: 'Conflict',
            headers: { 'Content-Type': 'application/json' },
          },
        ),
      ),
    );
    renderFlow();
    await submit();
    expect(
      screen.getByText('Could not open the pull request: file already exists'),
    ).toBeInTheDocument();
    expect(button('Create pull request')).toBeEnabled();
  });

  it.each([
    ['an Error', new Error('Login cancelled'), 'Login cancelled'],
    ['a non-Error value', 'popup closed', 'popup closed'],
  ])('shows a sign-in failure given %s', async (_label, failure, message) => {
    mockGetCredentials.mockRejectedValue(failure);
    renderFlow();
    await submit();
    expect(
      screen.getByText(`Could not open the pull request: ${message}`),
    ).toBeInTheDocument();
    expect(mockCreatePullRequest).not.toHaveBeenCalled();
  });

  it('shows progress while the pull request opens', async () => {
    let resolve: (value: unknown) => void = () => {};
    mockCreatePullRequest.mockReturnValue(new Promise(r => (resolve = r)));
    renderFlow();
    await submit();
    expect(button(/Opening pull request/)).toBeDisabled();
    expect(button('Back')).toBeDisabled();
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    await act(async () => resolve(opened));
  });

  it.each([
    ['', 'A file name is required.'],
    ['dir/catalog-info.yaml', 'Use a file name, not a path.'],
    ['catalog-info.json', 'The file name must end in .yaml or .yml.'],
  ])('rejects the file name %p', (value, message) => {
    renderFlow();
    fireEvent.change(field(/File name/), { target: { value } });
    expect(screen.getByText(message)).toBeInTheDocument();
    expect(button('Download')).toBeDisabled();
    expect(button('Create pull request')).toBeDisabled();
  });

  it('requires a pull request title', () => {
    renderFlow();
    fireEvent.change(field(/Pull request title/), { target: { value: ' ' } });
    expect(button('Create pull request')).toBeDisabled();
  });

  it('downloads the descriptor under the chosen file name', () => {
    const createObjectURL = jest.fn(() => 'blob:descriptor');
    const revokeObjectURL = jest.fn();
    Object.assign(URL, { createObjectURL, revokeObjectURL });
    const click = jest
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(function record(this: HTMLAnchorElement) {
        expect(this.download).toBe('bruno-orders.yaml');
        expect(this.href).toBe('blob:descriptor');
      });
    renderFlow();
    fireEvent.change(field(/File name/), {
      target: { value: ' bruno-orders.yaml ' },
    });
    fireEvent.click(button('Download'));
    expect(click).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:descriptor');
    click.mockRestore();
  });

  it('goes back', () => {
    const { onBack } = renderFlow();
    fireEvent.click(button('Back'));
    expect(onBack).toHaveBeenCalled();
  });
});
