import { ReactNode } from 'react';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { CollectionManifest } from '@usebruno/backstage-plugin-bruno-common';
import AddBrunoEntityPage from './AddBrunoEntityPage';

const mockUrlInput = jest.fn();
const mockMetaFields = jest.fn();
const mockFlowPicker = jest.fn();
const mockReview = jest.fn();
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

jest.mock('./ReviewEntityDetails', () => ({
  __esModule: true,
  default: (props: unknown) => {
    mockReview(props);
    return <div>review</div>;
  },
}));

jest.mock('@backstage/core-components', () => ({
  Header: ({ title }: { title: string }) => <h1>{title}</h1>,
  Content: ({ children }: { children: ReactNode }) => <main>{children}</main>,
  InfoCard: ({ children }: { children: ReactNode }) => <div>{children}</div>,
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
};

const lastProps = (mock: jest.Mock) =>
  mock.mock.calls[mock.mock.calls.length - 1][0];

const renderPage = (path = '/bruno/add') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <AddBrunoEntityPage />
    </MemoryRouter>,
  );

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
    mockReview.mockClear();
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
      title: 'orders',
    });
  });

  it('passes the partOf query parameter to the details step', () => {
    renderPage('/bruno/add?partOf=api:default/orders');
    completeUrlStep();
    expect(lastProps(mockMetaFields).initialPartOf).toBe('api:default/orders');
  });

  it('passes no partOf without the query parameter', () => {
    renderPage();
    completeUrlStep();
    expect(lastProps(mockMetaFields).initialPartOf).toBeUndefined();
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
    expect(screen.getByText('orders (orders)')).toBeInTheDocument();
  });

  const completeDetailsStep = () =>
    act(() => lastProps(mockMetaFields).onNext());

  it('lets the user pick how to register when runtime writes are allowed', () => {
    renderPage();
    completeUrlStep();
    completeDetailsStep();
    expect(screen.getByText('Register it')).toBeInTheDocument();
    expect(screen.getByText('flow picker')).toBeInTheDocument();
    expect(lastProps(mockFlowPicker).ingestionFlow).toBe(
      'PULL_REQUEST_CREATION',
    );
  });

  it('carries the picked flow to the review step', () => {
    renderPage();
    completeUrlStep();
    completeDetailsStep();
    act(() =>
      lastProps(mockFlowPicker).setIngestionFlow('ADD_DIRECTLY_TO_CATALOG'),
    );
    act(() => lastProps(mockFlowPicker).onNext());
    expect(screen.getByText('review')).toBeInTheDocument();
    expect(lastProps(mockReview)).toMatchObject({
      collectionUrl: URL,
      ingestionFlow: 'ADD_DIRECTLY_TO_CATALOG',
    });
    expect(
      screen.getByText('Add Entity directly to catalog'),
    ).toBeInTheDocument();
  });

  it('goes back from the flow picker to the details step', () => {
    renderPage();
    completeUrlStep();
    completeDetailsStep();
    act(() => lastProps(mockFlowPicker).onBack());
    expect(screen.getByText('meta fields')).toBeInTheDocument();
  });

  it('goes back from the review step to the flow picker', () => {
    renderPage();
    completeUrlStep();
    completeDetailsStep();
    act(() => lastProps(mockFlowPicker).onNext());
    act(() => lastProps(mockReview).onBack());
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
    expect(screen.queryByText('Register it')).toBeNull();
    expect(screen.getByText('review')).toBeInTheDocument();
    expect(lastProps(mockReview).ingestionFlow).toBe('PULL_REQUEST_CREATION');
    act(() => lastProps(mockReview).onBack());
    expect(screen.getByText('meta fields')).toBeInTheDocument();
  });
});
