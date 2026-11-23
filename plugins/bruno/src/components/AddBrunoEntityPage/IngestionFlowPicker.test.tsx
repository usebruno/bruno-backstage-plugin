import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { configApiRef } from '@backstage/frontend-plugin-api';
import { TestApiProvider, mockApis } from '@backstage/frontend-test-utils';
import IngestionFlowPicker from './IngestionFlowPicker';

const renderPicker = (
  ingestionFlow: 'PULL_REQUEST_CREATION' | 'ADD_DIRECTLY_TO_CATALOG',
  config: object = {},
) => {
  const props = {
    setIngestionFlow: jest.fn(),
    onBack: jest.fn(),
    onNext: jest.fn(),
  };
  render(
    <TestApiProvider apis={[[configApiRef, mockApis.config({ data: config })]]}>
      <IngestionFlowPicker ingestionFlow={ingestionFlow} {...props} />
    </TestApiProvider>,
  );
  return props;
};

const radio = (testId: string) =>
  within(screen.getByTestId(testId)).getByRole('radio');

describe('IngestionFlowPicker', () => {
  it('lists the pull request flow as recommended and the add-to-catalog flow', () => {
    renderPicker('PULL_REQUEST_CREATION');
    expect(
      screen.getByRole('radiogroup', {
        name: 'How to register the collection',
      }),
    ).toBe(screen.getByTestId('bruno-add-flow-picker'));
    expect(screen.getByTestId('bruno-add-flow-pull-request')).toHaveTextContent(
      'Create Pull Request (recommended)',
    );
    expect(
      screen.getByTestId('bruno-add-flow-add-to-catalog'),
    ).toHaveTextContent('Add Entity directly to catalog');
    expect(
      screen.getByTestId('bruno-add-flow-pull-request-description'),
    ).toHaveTextContent(/pull request to add a catalog-info\.yaml file/);
    expect(
      screen.getByTestId('bruno-add-flow-add-to-catalog-description'),
    ).toHaveTextContent(/without modifying the repository/);
  });

  it('names the configured entity file', () => {
    renderPicker('PULL_REQUEST_CREATION', {
      catalog: { import: { entityFilename: 'bruno.yaml' } },
    });
    expect(
      screen.getByTestId('bruno-add-flow-pull-request-description'),
    ).toHaveTextContent(/pull request to add a bruno\.yaml file/);
  });

  it('checks the current flow', () => {
    renderPicker('ADD_DIRECTLY_TO_CATALOG');
    expect(radio('bruno-add-flow-add-to-catalog')).toBeChecked();
    expect(radio('bruno-add-flow-pull-request')).not.toBeChecked();
  });

  it('picking a flow reports its key', async () => {
    const { setIngestionFlow } = renderPicker('PULL_REQUEST_CREATION');
    await userEvent.click(radio('bruno-add-flow-add-to-catalog'));
    expect(setIngestionFlow).toHaveBeenCalledWith('ADD_DIRECTLY_TO_CATALOG');
  });

  it('Back and Next call their handlers', async () => {
    const { onBack, onNext } = renderPicker('PULL_REQUEST_CREATION');
    await userEvent.click(screen.getByTestId('bruno-add-flow-back'));
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(onNext).not.toHaveBeenCalled();
    await userEvent.click(screen.getByTestId('bruno-add-flow-next'));
    expect(onNext).toHaveBeenCalledTimes(1);
  });
});
