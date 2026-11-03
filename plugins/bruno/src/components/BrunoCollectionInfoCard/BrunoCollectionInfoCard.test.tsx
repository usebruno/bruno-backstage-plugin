import { fireEvent, screen } from '@testing-library/react';
import { Entity } from '@backstage/catalog-model';
import { renderInTestApp } from '@backstage/test-utils';
import { EntityProvider } from '@backstage/plugin-catalog-react';
import { DOCS_ANNOTATION } from '@usebruno/backstage-plugin-bruno-common';
import { makeEntity } from '../testUtils';
import BrunoCollectionInfoCard from './BrunoCollectionInfoCard';

const url = 'https://github.com/o/r/tree/main/orders';

const collection = (
  metadata: Partial<Entity['metadata']> = {},
  spec: object = {},
) => makeEntity('Bruno', { name: 'orders', ...metadata }, { url, ...spec });

const renderCard = (entity: Entity) =>
  renderInTestApp(
    <EntityProvider entity={entity}>
      <BrunoCollectionInfoCard />
    </EntityProvider>,
  );

describe('BrunoCollectionInfoCard', () => {
  it('renders the Bruno title and the Open in Bruno button', async () => {
    await renderCard(collection());
    expect(screen.getByText('Bruno')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open in Bruno' })).toBeEnabled();
  });

  it('opens the collection in Bruno', async () => {
    const open = jest.spyOn(window, 'open').mockImplementation(() => null);
    await renderCard(collection());
    fireEvent.click(screen.getByRole('button', { name: 'Open in Bruno' }));
    expect(open).toHaveBeenCalledWith(
      expect.stringContaining('fetch.usebruno.com'),
      expect.anything(),
      expect.anything(),
    );
    open.mockRestore();
  });

  it('disables Open in Bruno without a source url', async () => {
    await renderCard(collection({}, { url: undefined }));
    expect(
      screen.getByRole('button', { name: 'Open in Bruno' }),
    ).toBeDisabled();
  });

  it('renders the collection docs as markdown', async () => {
    await renderCard(
      collection({
        annotations: {
          [DOCS_ANNOTATION]:
            '# Orders API\n\nSee [the guide](https://example.com).',
        },
      }),
    );
    expect(
      screen.getByRole('heading', { name: 'Orders API' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'the guide' })).toHaveAttribute(
      'target',
      '_blank',
    );
    expect(
      screen.queryByText('This collection has no docs.'),
    ).not.toBeInTheDocument();
  });

  it('shows an empty state without docs', async () => {
    await renderCard(collection());
    expect(
      screen.getByText('This collection has no docs.'),
    ).toBeInTheDocument();
  });
});
