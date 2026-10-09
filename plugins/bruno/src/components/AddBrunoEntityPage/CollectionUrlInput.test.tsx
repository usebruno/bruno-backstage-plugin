import { fireEvent, render, screen } from '@testing-library/react';
import { CollectionManifest } from '@usebruno/backstage-plugin-bruno-common';
import { Probe } from '../../../api/types';
import CollectionUrlInput from './CollectionUrlInput';

const mockInitiateUrlProbe = jest.fn();
const mockReset = jest.fn();
const mockMetadataTable = jest.fn();
let mockProbe: Probe;

jest.mock('../../../hooks/useCollectionProbe', () => ({
  __esModule: true,
  default: () => ({
    probe: mockProbe,
    initiateUrlProbe: mockInitiateUrlProbe,
    reset: mockReset,
  }),
}));

jest.mock('@backstage/core-components', () => ({
  StructuredMetadataTable: (props: { metadata: Record<string, unknown> }) => {
    mockMetadataTable(props.metadata);
    return null;
  },
}));

const URL = 'https://github.com/o/r/tree/main/orders';

const manifest: CollectionManifest = {
  format: 'bru',
  manifestPath: 'orders/bruno.json',
  rootPrefix: 'orders',
  name: 'Orders',
  version: '1.0',
};

const renderInput = (collectionUrl: string | null = null) => {
  const props = {
    setCollectionUrl: jest.fn(),
    setCollectionManifest: jest.fn(),
    onNext: jest.fn(),
  };
  render(<CollectionUrlInput collectionUrl={collectionUrl} {...props} />);
  return props;
};

const urlField = () =>
  screen.getByPlaceholderText(
    'https://github.com/owner/repo/tree/main/collection',
  );
const button = (name: string) => screen.getByRole('button', { name });

const typeAndAnalyze = (url: string) => {
  fireEvent.change(urlField(), { target: { value: url } });
  fireEvent.click(button('Analyze'));
};

describe('CollectionUrlInput', () => {
  beforeEach(() => {
    mockProbe = { status: 'empty' };
    mockInitiateUrlProbe.mockClear();
    mockReset.mockClear();
    mockMetadataTable.mockClear();
  });

  it('prefills the url from a previous visit', () => {
    renderInput(URL);
    expect(urlField()).toHaveValue(URL);
  });

  it('probes the typed url on Analyze', () => {
    renderInput();
    typeAndAnalyze(URL);
    expect(mockInitiateUrlProbe).toHaveBeenCalledWith(URL);
  });

  it('does not probe an empty url', () => {
    renderInput();
    fireEvent.click(button('Analyze'));
    expect(mockInitiateUrlProbe).not.toHaveBeenCalled();
  });

  it('disables Analyze and shows progress while probing', () => {
    mockProbe = { status: 'probing' };
    renderInput(URL);
    expect(button('Analyze')).toBeDisabled();
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(
      screen.getByText('Looking for a Bruno collection at this URL…'),
    ).toBeInTheDocument();
  });

  it.each<Probe['status']>(['empty', 'probing', 'no-manifest'])(
    'disables Next while the probe is %s',
    status => {
      mockProbe = { status } as Probe;
      renderInput(URL);
      expect(button('Next')).toBeDisabled();
    },
  );

  it('describes a found collection', () => {
    mockProbe = { status: 'found', manifest };
    renderInput(URL);
    expect(screen.getByText(/version 1\.0/)).toBeInTheDocument();
    expect(screen.getByText('orders/bruno.json')).toBeInTheDocument();
    expect(mockMetadataTable).toHaveBeenCalledWith({
      Collection: 'Orders',
      Format: 'Bruno (bruno.json)',
      Manifest: 'orders/bruno.json',
      Version: '1.0',
    });
  });

  it('labels an OpenCollection manifest and an unnamed collection', () => {
    mockProbe = {
      status: 'found',
      manifest: {
        format: 'opencollection',
        manifestPath: 'opencollection.yml',
        rootPrefix: '',
        description: 'All orders',
      },
    };
    renderInput(URL);
    expect(mockMetadataTable).toHaveBeenCalledWith({
      Collection: '(unnamed)',
      Format: 'OpenCollection (YAML)',
      Manifest: 'opencollection.yml',
      Description: 'All orders',
    });
  });

  it('hands the probed url and manifest to the page on Next', () => {
    mockProbe = { status: 'found', manifest };
    const props = renderInput();
    typeAndAnalyze(URL);
    fireEvent.click(button('Next'));
    expect(props.setCollectionUrl).toHaveBeenCalledWith(URL);
    expect(props.setCollectionManifest).toHaveBeenCalledWith(manifest);
    expect(props.onNext).toHaveBeenCalled();
  });

  it('resets the probe when the url changes after Analyze', () => {
    renderInput();
    typeAndAnalyze(URL);
    fireEvent.change(urlField(), { target: { value: `${URL}-v2` } });
    expect(mockReset).toHaveBeenCalledTimes(1);
  });

  it('does not reset while typing before the first Analyze', () => {
    renderInput();
    fireEvent.change(urlField(), { target: { value: URL } });
    expect(mockReset).not.toHaveBeenCalled();
  });

  it('does not continue with a url edited after the probe', () => {
    mockProbe = { status: 'found', manifest };
    const props = renderInput();
    typeAndAnalyze(URL);
    fireEvent.change(urlField(), { target: { value: `${URL}-v2` } });
    fireEvent.click(button('Next'));
    expect(props.onNext).not.toHaveBeenCalled();
  });

  it.each<[Probe, RegExp]>([
    [
      { status: 'invalid', message: 'Enter a valid URL.' },
      /Enter a valid URL\./,
    ],
    [{ status: 'no-manifest' }, /found at this URL/],
    [
      { status: 'unreadable', message: 'Not Found' },
      /could not read this URL: Not Found/,
    ],
  ])('marks the field invalid and explains %#', (probe, message) => {
    mockProbe = probe;
    renderInput(URL);
    expect(urlField()).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText(message)).toBeInTheDocument();
  });

  it('does not mark a found url invalid', () => {
    mockProbe = { status: 'found', manifest };
    renderInput(URL);
    expect(urlField()).toHaveAttribute('aria-invalid', 'false');
  });
});
