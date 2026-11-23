import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { BrunoEntity } from '@usebruno/backstage-plugin-bruno-common';
import CollectionActions from './CollectionActions';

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

const renderActions = (entity: BrunoEntity) =>
  render(
    <MemoryRouter>
      <CollectionActions collection={entity} />
    </MemoryRouter>,
  );

describe('CollectionActions', () => {
  const open = jest.spyOn(window, 'open').mockImplementation(() => null);

  afterEach(() => open.mockClear());
  afterAll(() => open.mockRestore());

  it('opens the collection in Bruno', () => {
    renderActions(collection('https://github.com/o/r'));
    fireEvent.click(screen.getByTestId('bruno-card-open-in-bruno-orders'));
    expect(open).toHaveBeenCalledWith(
      expect.stringContaining(encodeURIComponent('https://github.com/o/r')),
      '_blank',
      'noopener,noreferrer',
    );
  });

  it('disables Open in Bruno when the collection has no source url', () => {
    renderActions(collection());
    expect(
      screen.getByTestId('bruno-card-open-in-bruno-orders'),
    ).toBeDisabled();
  });

  it('labels the actions with the collection name', () => {
    renderActions(collection());
    expect(
      screen.getByTestId('bruno-card-open-in-bruno-orders'),
    ).toHaveAttribute('aria-label', 'Open orders in Bruno');
    expect(
      screen.getByTestId('bruno-card-view-collection-orders'),
    ).toHaveAttribute('aria-label', 'View Bruno Collection orders');
  });

  it('links to the collection tab', () => {
    renderActions(collection());
    expect(
      screen.getByTestId('bruno-card-view-collection-orders'),
    ).toHaveAttribute('href', '/catalog/default/bruno/orders/collection');
  });
});
