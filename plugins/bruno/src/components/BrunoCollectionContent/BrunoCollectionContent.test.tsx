import { render, screen } from '@testing-library/react';
import BrunoCollectionContent from './BrunoCollectionContent';

const mockEntity = {
  apiVersion: 'usebruno.com/v1alpha1',
  kind: 'Bruno',
  metadata: { name: 'payments', namespace: 'default' },
  spec: { type: 'collection' },
};

jest.mock('@backstage/plugin-catalog-react', () => ({
  useEntity: () => ({ entity: mockEntity }),
}));
jest.mock('../CollectionView', () => ({
  __esModule: true,
  default: ({ entity, parentEntity }: any) => (
    <div data-testid="stub-collection-view">
      collection {entity.metadata.name}
      {parentEntity ? ' with parent' : ''}
    </div>
  ),
}));

describe('BrunoCollectionContent', () => {
  it('renders the current Bruno entity without a parent', () => {
    render(<BrunoCollectionContent />);

    expect(screen.getByTestId('stub-collection-view')).toHaveTextContent(
      /^collection payments$/,
    );
  });
});
