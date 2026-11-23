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
  __esModule: true,
  default: () => mockRuntimeWrites,
}));

jest.mock('./IngestionFlowPicker', () => ({
  __esModule: true,
  default: (props: unknown) => {
    mockFlowPicker(props);
    return <div data-testid="stub-flow-picker">flow picker</div>;
  },
}));

jest.mock('./EntityCreation', () => ({
  __esModule: true,
  default: (props: unknown) => {
    mockEntityCreation(props);
    return <div data-testid="stub-entity-creation">entity creation</div>;
  },
}));

jest.mock('./CreationReview', () => ({
  __esModule: true,
  default: (props: unknown) => {
    mockCreationReview(props);
    return <div data-testid="stub-creation-review">creation review</div>;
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
    return <div data-testid="stub-url-input">url input</div>;
  },
}));

jest.mock('./CollectionMetaFields', () => ({
  __esModule: true,
  default: (props: unknown) => {
    mockMetaFields(props);
    return <div data-testid="stub-meta-fields">meta fields</div>;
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
    expect(screen.getByTestId('stub-url-input')).toBeInTheDocument();
    expect(lastProps(mockUrlInput).collectionUrl).toBeNull();
  });

  it('moves to the details step with fields seeded from the manifest', () => {
    renderPage();
    completeUrlStep();
    expect(screen.getByTestId('stub-meta-fields')).toBeInTheDocument();
    expect(screen.getByTestId('bruno-add-step-url-summary')).toHaveTextContent(
      URL,
    );
    expect(lastProps(mockMetaFields).collectionDetails).toMatchObject({
      name: 'orders',
      title: 'Orders',
    });
  });

  it('goes back to the url step keeping the url', () => {
    renderPage();
    completeUrlStep();
    act(() => lastProps(mockMetaFields).onBack());
    expect(screen.getByTestId('stub-url-input')).toBeInTheDocument();
    expect(lastProps(mockUrlInput).collectionUrl).toBe(URL);
  });

  it('summarises the details once past that step', () => {
    renderPage();
    completeUrlStep();
    act(() => lastProps(mockMetaFields).onNext());
    expect(
      screen.getByTestId('bruno-add-step-describe-summary'),
    ).toHaveTextContent('Orders (orders)');
  });

  const completeDetailsStep = () =>
    act(() => lastProps(mockMetaFields).onNext());

  it('lets the user pick how to register when runtime writes are allowed', () => {
    renderPage();
    completeUrlStep();
    completeDetailsStep();
    expect(screen.getByTestId('bruno-add-step-register')).toHaveTextContent(
      'Choose how to register',
    );
    expect(screen.getByTestId('stub-flow-picker')).toBeInTheDocument();
    expect(lastProps(mockFlowPicker).ingestionFlow).toBe(
      'PULL_REQUEST_CREATION',
    );
    expect(screen.getByTestId('bruno-add-step-create')).toHaveTextContent(
      'Review Pull Request',
    );
  });

  it('carries the picked flow to the entity creation step', () => {
    renderPage();
    completeUrlStep();
    completeDetailsStep();
    act(() =>
      lastProps(mockFlowPicker).setIngestionFlow('ADD_DIRECTLY_TO_CATALOG'),
    );
    act(() => lastProps(mockFlowPicker).onNext());
    expect(screen.getByTestId('stub-entity-creation')).toBeInTheDocument();
    expect(lastProps(mockEntityCreation)).toMatchObject({
      collectionUrl: URL,
      ingestionFlow: 'ADD_DIRECTLY_TO_CATALOG',
    });
    expect(
      screen.getByTestId('bruno-add-step-register-summary'),
    ).toHaveTextContent('Add Entity directly to catalog');
    expect(screen.getByTestId('bruno-add-step-create')).toHaveTextContent(
      'Review Details',
    );
  });

  it('goes back from the flow picker to the details step', () => {
    renderPage();
    completeUrlStep();
    completeDetailsStep();
    act(() => lastProps(mockFlowPicker).onBack());
    expect(screen.getByTestId('stub-meta-fields')).toBeInTheDocument();
  });

  it('goes back from the entity creation step to the flow picker', () => {
    renderPage();
    completeUrlStep();
    completeDetailsStep();
    act(() => lastProps(mockFlowPicker).onNext());
    act(() => lastProps(mockEntityCreation).onBack());
    expect(screen.getByTestId('stub-flow-picker')).toBeInTheDocument();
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
    expect(screen.queryByTestId('bruno-add-step-register')).toBeNull();
    expect(screen.getByTestId('stub-entity-creation')).toBeInTheDocument();
    expect(lastProps(mockEntityCreation).ingestionFlow).toBe(
      'PULL_REQUEST_CREATION',
    );
    act(() => lastProps(mockEntityCreation).onBack());
    expect(screen.getByTestId('stub-meta-fields')).toBeInTheDocument();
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
    expect(screen.getByTestId('bruno-add-step-review')).toHaveTextContent(
      'Finish',
    );
    expect(screen.getByTestId('stub-creation-review')).toBeInTheDocument();
    expect(lastProps(mockCreationReview).outcome).toEqual({
      kind: 'pullRequest',
      pullRequest,
    });
    expect(
      screen.getByTestId('bruno-add-step-register-summary'),
    ).toHaveTextContent('Create Pull Request');
    expect(screen.getByTestId('bruno-add-step-create')).toHaveTextContent(
      'Review Pull Request',
    );
  });

  it('starts over from the first step with cleared details', () => {
    openPullRequest();
    act(() => lastProps(mockCreationReview).onStartOver());
    expect(screen.getByTestId('stub-url-input')).toBeInTheDocument();
    expect(lastProps(mockUrlInput).collectionUrl).toBeNull();
    expect(screen.queryByTestId('bruno-add-step-url-summary')).toBeNull();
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
    expect(screen.getByTestId('bruno-add-step-review')).toHaveTextContent(
      'Finish',
    );
    expect(screen.getByTestId('stub-creation-review')).toBeInTheDocument();
    expect(lastProps(mockCreationReview).outcome).toEqual({
      kind: 'entity',
      entity: createdEntity,
    });
  });

  it('starts over after creating an entity', () => {
    createEntity();
    act(() => lastProps(mockCreationReview).onStartOver());
    expect(screen.getByTestId('stub-url-input')).toBeInTheDocument();
    expect(screen.queryByTestId('stub-creation-review')).toBeNull();
  });
});
