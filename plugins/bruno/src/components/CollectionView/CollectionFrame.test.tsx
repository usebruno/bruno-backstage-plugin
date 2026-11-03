import { act, fireEvent, render, screen } from '@testing-library/react';
import CollectionFrame from './CollectionFrame';

const mockGetDocsUrl = jest.fn();
const mockBrunoApi = { getDocsUrl: mockGetDocsUrl };

jest.mock('@material-ui/core/styles', () => ({
  ...jest.requireActual('@material-ui/core/styles'),
  useTheme: () => ({
    palette: { type: 'light' },
    spacing: (n: number) => n * 8,
  }),
}));
jest.mock('@backstage/frontend-plugin-api', () => ({
  ...jest.requireActual('../testUtils').frontendPluginApiMock(),
  useApi: () => mockBrunoApi,
}));
jest.mock('@backstage/core-components', () => ({
  ...jest.requireActual('@backstage/core-components'),
  Progress: () => <span data-testid="stub-progress">loading</span>,
}));

const SRC = 'http://backend/api/bruno/entities/team-a/payments/docs';

describe('CollectionFrame', () => {
  beforeEach(() => {
    mockGetDocsUrl.mockReset();
    Object.defineProperty(window, 'innerHeight', {
      configurable: true,
      value: 900,
    });
  });

  it('fills the viewport below the frame, with a minimum height', async () => {
    mockGetDocsUrl.mockResolvedValue(SRC);
    const top = jest
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockReturnValue({ top: 300 } as DOMRect);

    render(<CollectionFrame namespace="team-a" name="payments" />);
    const frame = await screen.findByTestId('bruno-collection-frame');
    expect(frame).toHaveStyle({ height: '576px' });

    top.mockReturnValue({ top: 700 } as DOMRect);
    act(() => {
      window.dispatchEvent(new Event('resize'));
    });

    expect(frame).toHaveStyle({ height: '320px' });
    top.mockRestore();
  });

  it('recomputes the height when it renders again after moving', async () => {
    mockGetDocsUrl.mockResolvedValue(SRC);
    const top = jest
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockReturnValue({ top: 300 } as DOMRect);

    const { rerender } = render(
      <CollectionFrame namespace="team-a" name="payments" />,
    );
    const frame = await screen.findByTestId('bruno-collection-frame');
    expect(frame).toHaveStyle({ height: '576px' });

    top.mockReturnValue({ top: 252 } as DOMRect);
    rerender(<CollectionFrame namespace="team-a" name="payments" />);

    expect(frame).toHaveStyle({ height: '624px' });
    top.mockRestore();
  });

  it('leaves the height to the full screen layout', async () => {
    mockGetDocsUrl.mockResolvedValue(SRC);

    render(<CollectionFrame namespace="team-a" name="payments" fullScreen />);

    const frame = await screen.findByTestId('bruno-collection-frame');
    expect(frame.style.height).toBe('');
  });

  it('resolves the url again for a different collection', async () => {
    mockGetDocsUrl.mockResolvedValue(SRC);

    const { rerender } = render(
      <CollectionFrame namespace="team-a" name="payments" />,
    );
    await screen.findByTestId('bruno-collection-frame');
    rerender(<CollectionFrame namespace="team-a" name="refunds" />);
    await screen.findByTestId('bruno-collection-frame');

    expect(mockGetDocsUrl).toHaveBeenNthCalledWith(
      1,
      'team-a',
      'payments',
      'light',
    );
    expect(mockGetDocsUrl).toHaveBeenNthCalledWith(
      2,
      'team-a',
      'refunds',
      'light',
    );
  });

  it('sandboxes the frame and shows progress until it loads', async () => {
    mockGetDocsUrl.mockResolvedValue(SRC);

    render(<CollectionFrame namespace="team-a" name="payments" />);
    const frame = await screen.findByTestId('bruno-collection-frame');

    expect(frame).toHaveAttribute(
      'sandbox',
      'allow-scripts allow-same-origin allow-popups',
    );
    expect(frame).toHaveAttribute('src', SRC);
    expect(screen.getByTestId('stub-progress')).toBeInTheDocument();

    fireEvent.load(frame);

    expect(screen.queryByTestId('stub-progress')).not.toBeInTheDocument();
  });
});
