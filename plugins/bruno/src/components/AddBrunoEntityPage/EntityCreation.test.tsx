import { render, screen } from '@testing-library/react';
import EntityCreation from './EntityCreation';

const mockPullRequestFlow = jest.fn();
const mockRuntimeFlow = jest.fn();

jest.mock('./CreatePullRequestFlow', () => ({
  __esModule: true,
  default: (props: unknown) => {
    mockPullRequestFlow(props);
    return <div data-testid="stub-pull-request-flow" />;
  },
}));

jest.mock('./CreateRuntimeEntityFlow', () => ({
  __esModule: true,
  default: (props: unknown) => {
    mockRuntimeFlow(props);
    return <div data-testid="stub-runtime-flow" />;
  },
}));

const URL = 'https://github.com/o/r/tree/main/orders';
const details = { name: 'orders', title: 'Orders', partOf: [], owner: null };

const renderCreation = (
  ingestionFlow: 'PULL_REQUEST_CREATION' | 'ADD_DIRECTLY_TO_CATALOG',
) => {
  const handlers = {
    onBack: jest.fn(),
    onPullRequestCreated: jest.fn(),
    onEntityCreated: jest.fn(),
  };
  render(
    <EntityCreation
      collectionUrl={URL}
      collectionDetails={details}
      ingestionFlow={ingestionFlow}
      {...handlers}
    />,
  );
  return handlers;
};

describe('EntityCreation', () => {
  beforeEach(() => {
    mockPullRequestFlow.mockClear();
    mockRuntimeFlow.mockClear();
  });

  it('renders the pull request flow with its onCreated', () => {
    const handlers = renderCreation('PULL_REQUEST_CREATION');
    expect(screen.getByTestId('stub-pull-request-flow')).toBeInTheDocument();
    expect(screen.queryByTestId('stub-runtime-flow')).not.toBeInTheDocument();
    expect(mockPullRequestFlow).toHaveBeenCalledWith({
      collectionDetails: details,
      collectionUrl: URL,
      onBack: handlers.onBack,
      onCreated: handlers.onPullRequestCreated,
    });
  });

  it('renders the runtime flow with its onCreated', () => {
    const handlers = renderCreation('ADD_DIRECTLY_TO_CATALOG');
    expect(screen.getByTestId('stub-runtime-flow')).toBeInTheDocument();
    expect(
      screen.queryByTestId('stub-pull-request-flow'),
    ).not.toBeInTheDocument();
    expect(mockRuntimeFlow).toHaveBeenCalledWith({
      collectionDetails: details,
      collectionUrl: URL,
      onBack: handlers.onBack,
      onCreated: handlers.onEntityCreated,
    });
  });
});
