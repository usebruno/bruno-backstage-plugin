import { ReactNode } from 'react';
import { act, render, screen } from '@testing-library/react';
import { CollectionManifest } from '@usebruno/backstage-plugin-bruno-common';
import AddBrunoEntityPage from './AddBrunoEntityPage';

const mockUrlInput = jest.fn();
const mockMetaFields = jest.fn();
const mockFlowPicker = jest.fn();
const mockEntityCreation = jest.fn();
const mockCreationReview = jest.fn();
let mockAllowed: boolean;
let mockRuntimeWrites: boolean;

jest.mock('@backstage/plugin-permission-react', () => ({
  usePermission: () => ({ allowed: mockAllowed, loading: false }),
}));

jest.mock('../../hooks/useRuntimeWritesEnabled', () => ({
  useRuntimeWritesEnabled: () => mockRuntimeWrites,
}));

jest.mock('./IngestionFlowPicker', () => ({
  __esModule: true,
  default: (props: unknown) => {
    mockFlowPicker(props);
    return <div>flow picker</div>;
  },
}));

jest.mock('./EntityCreation', () => ({
  __esModule: true,
  default: (props: unknown) => {
    mockEntityCreation(props);
    return <div>entity creation</div>;
  },
}));

jest.mock('./CreationReview', () => ({
  __esModule: true,
  default: (props: unknown) => {
    mockCreationReview(props);
    return <div>creation review</div>;
  },
}));

jest.mock('@backstage/core-components', () => ({
  Header: ({ title }: { title: string }) => <h1>{title}</h1>,
  Content: ({ children }: { children: ReactNode }) => <main>{children}</main>,
  InfoCard: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Link: ({ children, to }: { children: ReactNode; to: string }) => (
    <a href={to}>{children}</a>
  ),
}));

jest.mock('./CollectionUrlInput', () => ({
  __esModule: true,
  default: (props: unknown) => {
    mockUrlInput(props);
    return <div>url input</div>;
  },
}));

jest.mock('./CollectionMetaFields', () => ({
  __esModule: true,
  default: (props: unknown) => {
    mockMetaFields(props);
    return <div>meta fields</div>;
  },
}));

const URL = 'https://github.com/o/r/tree/main/orders';
const manifest: CollectionManifest = {
  format: 'bru',
  manifestPath: 'bruno.json',
  rootPrefix: '',
  name: 'orders',
  title: 'Orders',
};

const lastProps = (mock: jest.Mock) =>
  mock.mock.calls[mock.mock.calls.length - 1][0];

const renderPage = () => render(<AddBrunoEntityPage />);

const completeUrlStep = () =>
  act(() => {
    const props = lastProps(mockUrlInput);
    props.setCollectionUrl(URL);
    props.setCollectionManifest(manifest);
    props.onNext();
  });

describe('AddBrunoEntityPage', () => {
  beforeEach(() => {
    mockUrlInput.mockClear();
    mockMetaFields.mockClear();
    mockFlowPicker.mockClear();
    mockEntityCreation.mockClear();
    mockCreationReview.mockClear();
    mockAllowed = true;
    mockRuntimeWrites = true;
  });

  it('starts on the url step', () => {
    renderPage();
    expect(
      screen.getByRole('heading', { name: 'Add Bruno Collection' }),
    ).toBeInTheDocument();
    expect(screen.getByText('url input')).toBeInTheDocument();
    expect(lastProps(mockUrlInput).collectionUrl).toBeNull();
  });

  it('moves to the details step with fields seeded from the manifest', () => {
    renderPage();
    completeUrlStep();
    expect(screen.getByText('meta fields')).toBeInTheDocument();
    expect(screen.getByText(URL)).toBeInTheDocument();
    expect(lastProps(mockMetaFields).collectionDetails).toMatchObject({
      name: 'orders',
      title: 'Orders',
    });
  });

  it('goes back to the url step keeping the url', () => {
    renderPage();
    completeUrlStep();
    act(() => lastProps(mockMetaFields).onBack());
    expect(screen.getByText('url input')).toBeInTheDocument();
    expect(lastProps(mockUrlInput).collectionUrl).toBe(URL);
  });

  it('summarises the details once past that step', () => {
    renderPage();
    completeUrlStep();
    act(() => lastProps(mockMetaFields).onNext());
    expect(screen.getByText('Orders (orders)')).toBeInTheDocument();
  });

  const completeDetailsStep = () =>
    act(() => lastProps(mockMetaFields).onNext());

  it('lets the user pick how to register when runtime writes are allowed', () => {
    renderPage();
    completeUrlStep();
    completeDetailsStep();
    expect(screen.getByText('Choose how to add')).toBeInTheDocument();
    expect(screen.getByText('flow picker')).toBeInTheDocument();
    expect(lastProps(mockFlowPicker).ingestionFlow).toBe(
      'PULL_REQUEST_CREATION',
    );
    expect(screen.getByText('Review Pull Request')).toBeInTheDocument();
  });

  it('carries the picked flow to the entity creation step', () => {
    renderPage();
    completeUrlStep();
    completeDetailsStep();
    act(() =>
      lastProps(mockFlowPicker).setIngestionFlow('ADD_DIRECTLY_TO_CATALOG'),
    );
    act(() => lastProps(mockFlowPicker).onNext());
    expect(screen.getByText('entity creation')).toBeInTheDocument();
    expect(lastProps(mockEntityCreation)).toMatchObject({
      collectionUrl: URL,
      ingestionFlow: 'ADD_DIRECTLY_TO_CATALOG',
    });
    expect(
      screen.getByText('Add Entity directly to catalog'),
    ).toBeInTheDocument();
    expect(screen.getByText('Review Details')).toBeInTheDocument();
  });

  it('goes back from the flow picker to the details step', () => {
    renderPage();
    completeUrlStep();
    completeDetailsStep();
    act(() => lastProps(mockFlowPicker).onBack());
    expect(screen.getByText('meta fields')).toBeInTheDocument();
  });

  it('goes back from the entity creation step to the flow picker', () => {
    renderPage();
    completeUrlStep();
    completeDetailsStep();
    act(() => lastProps(mockFlowPicker).onNext());
    act(() => lastProps(mockEntityCreation).onBack());
    expect(screen.getByText('flow picker')).toBeInTheDocument();
  });

  it.each([
    ['runtime writes are off', { runtimeWrites: false, allowed: true }],
    [
      'the user may not create collections',
      { runtimeWrites: true, allowed: false },
    ],
  ])('skips the flow picker when %s', (_label, flags) => {
    mockRuntimeWrites = flags.runtimeWrites;
    mockAllowed = flags.allowed;
    renderPage();
    completeUrlStep();
    completeDetailsStep();
    expect(screen.queryByText('Choose how to add')).toBeNull();
    expect(screen.getByText('entity creation')).toBeInTheDocument();
    expect(lastProps(mockEntityCreation).ingestionFlow).toBe(
      'PULL_REQUEST_CREATION',
    );
    act(() => lastProps(mockEntityCreation).onBack());
    expect(screen.getByText('meta fields')).toBeInTheDocument();
  });

  const pullRequest = {
    link: 'https://github.com/o/r/pull/7',
    location: 'https://github.com/o/r/blob/main/catalog-info.yaml',
    locationRegistered: true,
  };

  const openPullRequest = () => {
    renderPage();
    completeUrlStep();
    completeDetailsStep();
    act(() => lastProps(mockFlowPicker).onNext());
    act(() => lastProps(mockEntityCreation).onPullRequestCreated(pullRequest));
  };

  it('shows the opened pull request in a final step', () => {
    openPullRequest();
    expect(screen.getByText('Finish')).toBeInTheDocument();
    expect(screen.getByText('creation review')).toBeInTheDocument();
    expect(lastProps(mockCreationReview).outcome).toEqual({
      kind: 'pullRequest',
      pullRequest,
    });
    expect(screen.getByText('Create Pull Request')).toBeInTheDocument();
    expect(screen.getByText('Review Pull Request')).toBeInTheDocument();
  });

  it('starts over from the first step with cleared details', () => {
    openPullRequest();
    act(() => lastProps(mockCreationReview).onStartOver());
    expect(screen.getByText('url input')).toBeInTheDocument();
    expect(lastProps(mockUrlInput).collectionUrl).toBeNull();
    expect(screen.queryByText(URL)).toBeNull();
    completeUrlStep();
    completeDetailsStep();
    expect(lastProps(mockFlowPicker).ingestionFlow).toBe(
      'PULL_REQUEST_CREATION',
    );
  });

  const createdEntity = {
    name: 'orders',
    title: 'Orders',
    namespace: 'default' as const,
    entityRef: 'bruno:default/orders',
    url: URL,
  };

  const createEntity = () => {
    renderPage();
    completeUrlStep();
    completeDetailsStep();
    act(() =>
      lastProps(mockFlowPicker).setIngestionFlow('ADD_DIRECTLY_TO_CATALOG'),
    );
    act(() => lastProps(mockFlowPicker).onNext());
    act(() => lastProps(mockEntityCreation).onEntityCreated(createdEntity));
  };

  it('shows the created entity in the review step', () => {
    createEntity();
    expect(screen.getByText('Finish')).toBeInTheDocument();
    expect(screen.getByText('creation review')).toBeInTheDocument();
    expect(lastProps(mockCreationReview).outcome).toEqual({
      kind: 'entity',
      entity: createdEntity,
    });
  });

  it('starts over after creating an entity', () => {
    createEntity();
    act(() => lastProps(mockCreationReview).onStartOver());
    expect(screen.getByText('url input')).toBeInTheDocument();
    expect(screen.queryByText('creation review')).toBeNull();
  });
});
