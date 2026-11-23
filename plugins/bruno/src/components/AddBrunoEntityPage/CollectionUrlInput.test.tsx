import { fireEvent, render, screen, within } from '@testing-library/react';
import { CollectionManifest } from '@usebruno/backstage-plugin-bruno-common';
import { Probe } from '../../api/types';
import CollectionUrlInput from './CollectionUrlInput';

const mockInitiateUrlProbe = jest.fn();
const mockReset = jest.fn();
const mockMetadataTable = jest.fn();
let mockProbe: Probe;

jest.mock('../../hooks/useCollectionProbe', () => ({
  __esModule: true,
  default: () => ({
    probe: mockProbe,
    initiateUrlProbe: mockInitiateUrlProbe,
    reset: mockReset,
  }),
}));

jest.mock('./DetailsTable', () => ({
  __esModule: true,
  default: (props: { rows: Record<string, unknown> }) => {
    mockMetadataTable(props.rows);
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
  within(screen.getByTestId('bruno-add-url-input')).getByRole('textbox');
const analyzeButton = () => screen.getByTestId('bruno-add-url-analyze');
const nextButton = () => screen.getByTestId('bruno-add-url-next');
const verdict = () => screen.getByTestId('bruno-add-probe-verdict');

const typeAndAnalyze = (url: string) => {
  fireEvent.change(urlField(), { target: { value: url } });
  fireEvent.click(analyzeButton());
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

  it('starts empty without a previous url', () => {
    renderInput(null);
    expect(urlField()).toHaveValue('');
    expect(urlField()).toHaveAttribute(
      'placeholder',
      'https://github.com/owner/repo/tree/main/collection',
    );
  });

  it('probes and saves the trimmed url', () => {
    mockProbe = { status: 'found', manifest };
    const props = renderInput();
    typeAndAnalyze(`  ${URL} `);
    expect(mockInitiateUrlProbe).toHaveBeenCalledWith(URL);
    fireEvent.click(nextButton());
    expect(props.setCollectionUrl).toHaveBeenCalledWith(URL);
  });

  it('does not probe a whitespace-only url', () => {
    renderInput();
    typeAndAnalyze('   ');
    expect(mockInitiateUrlProbe).not.toHaveBeenCalled();
  });

  it('does not probe an empty url', () => {
    renderInput();
    fireEvent.click(analyzeButton());
    expect(mockInitiateUrlProbe).not.toHaveBeenCalled();
  });

  it('disables Analyze and shows progress while probing', () => {
    mockProbe = { status: 'probing' };
    renderInput(URL);
    expect(analyzeButton()).toBeDisabled();
    expect(screen.getByTestId('bruno-add-probe-progress')).toBeInTheDocument();
    expect(verdict()).toHaveTextContent(
      'Looking for a Bruno collection at this URL…',
    );
  });

  it.each<Probe['status']>(['empty', 'probing', 'no-manifest'])(
    'disables Next while the probe is %s',
    status => {
      mockProbe = { status } as Probe;
      renderInput(URL);
      expect(nextButton()).toBeDisabled();
    },
  );

  it('describes a found collection', () => {
    mockProbe = { status: 'found', manifest };
    renderInput(URL);
    expect(verdict()).toHaveTextContent(/version 1\.0/);
    expect(verdict()).toHaveTextContent('orders/bruno.json');
    expect(screen.getByTestId('bruno-add-probe-found')).toBeInTheDocument();
    expect(
      screen.getByTestId('bruno-add-manifest-details'),
    ).toBeInTheDocument();
    expect(mockMetadataTable).toHaveBeenCalledWith({
      Name: 'Orders',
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
      Name: '(unnamed)',
      Format: 'OpenCollection (YAML)',
      Manifest: 'opencollection.yml',
      Description: 'All orders',
    });
  });

  it('hands the probed url and manifest to the page on Next', () => {
    mockProbe = { status: 'found', manifest };
    const props = renderInput();
    typeAndAnalyze(URL);
    fireEvent.click(nextButton());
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
    fireEvent.click(nextButton());
    expect(props.onNext).not.toHaveBeenCalled();
  });

  it.each<[Probe, RegExp]>([
    [
      { status: 'invalid', message: 'Enter a valid URL.' },
      /Enter a valid URL\./,
    ],
    [
      { status: 'no-manifest' },
      /No bruno\.json or opencollection\.yml found at this URL/,
    ],
    [
      { status: 'unreadable', message: 'Not Found' },
      /could not read this URL: Not Found/,
    ],
  ])('marks the field invalid and explains %#', (probe, message) => {
    mockProbe = probe;
    renderInput(URL);
    expect(urlField()).toHaveAttribute('aria-invalid', 'true');
    expect(verdict()).toHaveTextContent(message);
  });

  it('does not mark a found url invalid', () => {
    mockProbe = { status: 'found', manifest };
    renderInput(URL);
    expect(urlField()).toHaveAttribute('aria-invalid', 'false');
  });
});
