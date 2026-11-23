import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { Entity } from '@backstage/catalog-model';
import { CollectionDetails } from '../../hooks/useCollectionDetails';
import CreatePullRequestFlow from './CreatePullRequestFlow';

const mockSubmitPullRequest = jest.fn();
const mockAddLocation = jest.fn();
let mockEntityFilename: string | undefined;

const INTEGRATIONS: Record<string, { type: string; title: string }> = {
  'github.com': { type: 'github', title: 'github.com' },
  'ghe.example.com': { type: 'github', title: 'ghe.example.com' },
  'dev.azure.com': { type: 'azure', title: 'dev.azure.com' },
  'gitlab.com': { type: 'gitlab', title: 'gitlab.com' },
  'bitbucket.org': { type: 'bitbucket', title: 'bitbucket.org' },
};
const mockByUrl = (url: string) =>
  URL.canParse(url) ? INTEGRATIONS[new URL(url).hostname] : undefined;

jest.mock('@backstage/frontend-plugin-api', () => ({
  ...jest.requireActual('../testUtils').frontendPluginApiMock(),
  useApi: (ref: { id: string }) => {
    switch (ref.id) {
      case 'plugin.catalog-import.service':
        return { submitPullRequest: mockSubmitPullRequest };
      case 'plugin.catalog.service':
        return { addLocation: mockAddLocation };
      case 'core.scmintegrations':
        return { byUrl: mockByUrl };
      default:
        return { getOptionalString: () => mockEntityFilename };
    }
  },
}));

jest.mock('@backstage/integration-react', () => ({
  scmIntegrationsApiRef: { id: 'core.scmintegrations' },
}));

jest.mock('@backstage/plugin-catalog-import', () => ({
  catalogImportApiRef: { id: 'plugin.catalog-import.service' },
}));

jest.mock('@backstage/plugin-catalog-react', () => ({
  catalogApiRef: { id: 'plugin.catalog.service' },
}));

jest.mock('@backstage/ui', () => ({
  Alert: ({ title, description }: { title: string; description: string }) => (
    <div role="alert">
      {title}
      {description}
    </div>
  ),
}));

jest.mock('@backstage/core-components', () => ({
  CodeSnippet: ({ text }: { text: string }) => <pre>{text}</pre>,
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
  link: 'https://github.com/o/r/pull/7',
  location: 'https://github.com/o/r/blob/main/catalog-info.yaml',
};

const renderFlow = (
  overrides: Partial<CollectionDetails> = {},
  collectionUrl = COLLECTION_URL,
) => {
  const onBack = jest.fn();
  const onCreated = jest.fn();
  render(
    <CreatePullRequestFlow
      collectionUrl={collectionUrl}
      collectionDetails={{ ...details, ...overrides }}
      onBack={onBack}
      onCreated={onCreated}
    />,
  );
  return { onBack, onCreated };
};

const submitButton = () => screen.getByTestId('bruno-pr-submit');
const backButton = () => screen.getByTestId('bruno-pr-back');
const downloadButton = () => screen.getByTestId('bruno-pr-download');
const preview = () => screen.getByTestId('bruno-pr-preview');
const yamlBlock = () => screen.getByTestId('bruno-pr-yaml');
const titleField = () =>
  within(screen.getByTestId('bruno-pr-title')).getByRole('textbox');

const submit = async () => {
  await act(async () => {
    fireEvent.click(submitButton());
  });
};

describe('CreatePullRequestFlow', () => {
  beforeEach(() => {
    mockSubmitPullRequest.mockReset();
    mockAddLocation.mockReset();
    mockAddLocation.mockResolvedValue({});
    mockEntityFilename = undefined;
  });

  it('previews the descriptor at the repository root', () => {
    renderFlow();
    expect(preview()).toHaveTextContent(
      'https://github.com/o/r/catalog-info.yaml',
    );
    const yaml = yamlBlock();
    expect(yaml).toHaveTextContent('apiVersion: usebruno.com/v1alpha1');
    expect(yaml).toHaveTextContent('owner: group:default/team');
    expect(yaml).toHaveTextContent('- api:default/orders-api');
    expect(yaml).toHaveTextContent(`url: ${COLLECTION_URL}`);
  });

  it('uses the configured entity file name', () => {
    mockEntityFilename = 'bruno.yaml';
    renderFlow();
    expect(preview()).toHaveTextContent('https://github.com/o/r/bruno.yaml');
    expect(
      screen.getByText('bruno.yaml', { selector: 'code' }),
    ).toBeInTheDocument();
  });

  it('names the default entity file in the description', () => {
    renderFlow();
    expect(
      screen.getByText('catalog-info.yaml', { selector: 'code' }),
    ).toBeInTheDocument();
  });

  it.each([
    'https://github.com/o/r',
    'https://github.com/o/r/',
    'https://github.com/o/r?tab=readme-ov-file',
    'https://github.com/o/r#readme',
    'https://GitHub.com/o/r',
  ])('omits the collection url for the bare repository %s', url => {
    renderFlow({}, url);
    expect(yamlBlock()).not.toHaveTextContent('url:');
  });

  it('omits the collection url for an unparseable repository url', () => {
    renderFlow({}, 'not a url');
    expect(yamlBlock()).not.toHaveTextContent('url:');
  });

  it.each([
    'https://github.com/o/r/tree/develop',
    'https://gitlab.com/o/r/-/tree/develop',
  ])('keeps the collection url for the branch root %s', url => {
    renderFlow({}, url);
    expect(yamlBlock()).toHaveTextContent(`url: ${url}`);
  });

  it('omits the owner from the descriptor when none is set', () => {
    renderFlow({ owner: null });
    expect(yamlBlock()).not.toHaveTextContent('owner:');
  });

  it('has no file name field', () => {
    renderFlow();
    expect(screen.queryByLabelText(/File name/)).not.toBeInTheDocument();
  });

  it('opens the pull request through catalog import and registers the location', async () => {
    mockSubmitPullRequest.mockResolvedValue(opened);
    const { onCreated } = renderFlow();
    fireEvent.change(titleField(), {
      target: { value: ' Add orders ' },
    });
    fireEvent.change(
      within(screen.getByTestId('bruno-pr-body')).getByRole('textbox'),
      {
        target: { value: 'Please review' },
      },
    );
    await submit();
    expect(mockSubmitPullRequest).toHaveBeenCalledWith({
      repositoryUrl: 'https://github.com/o/r',
      fileContent: expect.stringContaining('name: orders'),
      title: 'Add orders',
      body: 'Please review',
    });
    expect(mockAddLocation).toHaveBeenCalledWith({
      type: 'url',
      target: opened.location,
    });
    expect(onCreated).toHaveBeenCalledWith({
      ...opened,
      locationRegistered: true,
      locationError: undefined,
    });
  });

  it('reports a location that could not be registered', async () => {
    mockSubmitPullRequest.mockResolvedValue(opened);
    mockAddLocation.mockRejectedValue(new Error('catalog down'));
    const { onCreated } = renderFlow();
    await submit();
    expect(onCreated).toHaveBeenCalledWith({
      ...opened,
      locationRegistered: false,
      locationError: 'catalog down',
    });
  });

  it.each([
    ['an Error', new Error('Login cancelled'), 'Login cancelled'],
    ['a non-Error value', 'popup closed', 'popup closed'],
  ])('shows a failure given %s', async (_label, failure, message) => {
    mockSubmitPullRequest.mockRejectedValue(failure);
    renderFlow();
    await submit();
    expect(screen.getByTestId('bruno-pr-error')).toHaveTextContent(
      `Could not open the pull request: ${message}`,
    );
    expect(submitButton()).toBeEnabled();
    expect(mockAddLocation).not.toHaveBeenCalled();
  });

  it('shows progress while the pull request opens', async () => {
    let resolve: (value: unknown) => void = () => {};
    mockSubmitPullRequest.mockReturnValue(new Promise(r => (resolve = r)));
    renderFlow();
    await submit();
    expect(submitButton()).toBeDisabled();
    expect(submitButton()).toHaveTextContent(/Opening pull request/);
    expect(backButton()).toBeDisabled();
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    await act(async () => resolve(opened));
  });

  it.each([
    ['GitLab', 'https://gitlab.com/g/r/-/tree/main/orders'],
    ['Bitbucket', 'https://bitbucket.org/t/r/src/main/orders'],
    ['this repository host', 'https://git.example.com/o/r/tree/main/orders'],
  ])('disables pull requests for %s', (label, url) => {
    renderFlow({}, url);
    expect(screen.getByRole('alert')).toHaveTextContent(
      `Pull requests are not supported for ${label}`,
    );
    expect(submitButton()).toBeDisabled();
    expect(downloadButton()).toBeEnabled();
  });

  it.each([
    ['GitHub', COLLECTION_URL],
    ['GitHub Enterprise', 'https://ghe.example.com/o/r/tree/main/orders'],
    ['Azure DevOps', 'https://dev.azure.com/org/project/_git/repo'],
  ])('allows pull requests for %s', (_label, url) => {
    renderFlow({}, url);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(submitButton()).toBeEnabled();
  });

  it.each([
    [' ', 'A pull request title is required.'],
    ['x'.repeat(256), 'The title must be at most 255 characters.'],
  ])('rejects the pull request title %#', (value, message) => {
    renderFlow();
    fireEvent.change(titleField(), { target: { value } });
    expect(screen.getByTestId('bruno-pr-title')).toHaveTextContent(message);
    expect(submitButton()).toBeDisabled();
  });

  it('downloads the descriptor under the entity file name', () => {
    const createObjectURL = jest.fn(() => 'blob:descriptor');
    const revokeObjectURL = jest.fn();
    Object.assign(URL, { createObjectURL, revokeObjectURL });
    const click = jest
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(function record(this: HTMLAnchorElement) {
        expect(this.download).toBe('catalog-info.yaml');
        expect(this.href).toBe('blob:descriptor');
      });
    renderFlow();
    fireEvent.click(downloadButton());
    expect(click).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:descriptor');
    click.mockRestore();
  });

  it('goes back', () => {
    const { onBack } = renderFlow();
    fireEvent.click(backButton());
    expect(onBack).toHaveBeenCalled();
  });
});
