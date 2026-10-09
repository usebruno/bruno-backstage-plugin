import { ReactNode } from 'react';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { CollectionManifest } from '@usebruno/backstage-plugin-bruno-common';
import AddBrunoEntityPage from './AddBrunoEntityPage';

const mockUrlInput = jest.fn();
const mockMetaFields = jest.fn();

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
});
