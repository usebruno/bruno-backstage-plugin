import { fireEvent, render, screen } from '@testing-library/react';
import { BrunoEntity } from '@usebruno/backstage-plugin-bruno-common';
import CollectionActions from './CollectionActions';

const navigate = jest.fn();

jest.mock('react-router-dom', () => ({
  useNavigate: () => navigate,
}));

jest.mock('@backstage/plugin-catalog-react', () => ({
  useEntityRefLink: () => (entity: BrunoEntity) =>
    `/catalog/default/bruno/${entity.metadata.name}`,
}));

const collection = (url?: string): BrunoEntity => ({
  apiVersion: 'usebruno.com/v1alpha1',
  kind: 'Bruno',
  metadata: { name: 'orders' },
  spec: { type: 'collection', ...(url && { url }) },
});

describe('CollectionActions', () => {
  const open = jest.spyOn(window, 'open').mockImplementation(() => null);

  afterEach(() => {
    open.mockClear();
    navigate.mockClear();
  });
  afterAll(() => open.mockRestore());

  it('opens the collection in Bruno', () => {
    render(
      <CollectionActions collection={collection('https://github.com/o/r')} />,
    );
    fireEvent.click(screen.getByTestId('bruno-card-open-in-bruno-orders'));
    expect(open).toHaveBeenCalledWith(
      expect.stringContaining(encodeURIComponent('https://github.com/o/r')),
      '_blank',
      'noopener,noreferrer',
    );
  });

  it('disables Open in Bruno when the collection has no source url', () => {
    render(<CollectionActions collection={collection()} />);
    expect(
      screen.getByTestId('bruno-card-open-in-bruno-orders'),
    ).toBeDisabled();
  });

  it('labels the actions with the collection name', () => {
    render(<CollectionActions collection={collection()} />);
    expect(
      screen.getByTestId('bruno-card-open-in-bruno-orders'),
    ).toHaveAttribute('aria-label', 'Open orders in Bruno');
    expect(
      screen.getByTestId('bruno-card-view-collection-orders'),
    ).toHaveAttribute('aria-label', 'View Bruno Collection orders');
  });

  it('navigates to the collection tab', () => {
    render(<CollectionActions collection={collection()} />);
    fireEvent.click(screen.getByTestId('bruno-card-view-collection-orders'));
    expect(navigate).toHaveBeenCalledWith(
      '/catalog/default/bruno/orders/collection',
    );
  });
});
