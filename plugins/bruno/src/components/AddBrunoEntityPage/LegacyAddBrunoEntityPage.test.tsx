import { screen } from '@testing-library/react';
import { renderInTestApp } from '@backstage/test-utils';
import LegacyAddBrunoEntityPage from './LegacyAddBrunoEntityPage';

jest.mock('./AddBrunoEntityPage', () => ({
  __esModule: true,
  default: () => <div data-testid="stub-add-bruno-entity-page" />,
}));

describe('LegacyAddBrunoEntityPage', () => {
  it('wraps the add page in a legacy page landmark', async () => {
    await renderInTestApp(<LegacyAddBrunoEntityPage />);
    const main = screen.getByRole('main');
    expect(main).toHaveAttribute('data-backstage-core-page');
    expect(main).toContainElement(
      screen.getByTestId('stub-add-bruno-entity-page'),
    );
  });
});
