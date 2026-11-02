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
jest.mock('../CollectionDocs', () => ({
  __esModule: true,
  default: ({ entity, parentEntity }: any) => (
    <div>
      docs for {entity.metadata.name}
      {parentEntity ? ' with parent' : ''}
    </div>
  ),
}));

describe('BrunoCollectionContent', () => {
  it('renders the docs of the current Bruno entity without a parent', () => {
    render(<BrunoCollectionContent />);

    expect(screen.getByText('docs for payments')).toBeInTheDocument();
  });
});
