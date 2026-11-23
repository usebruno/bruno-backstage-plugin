import { act, fireEvent, render, screen } from '@testing-library/react';
import { Entity } from '@backstage/catalog-model';
import { CollectionDetails } from '../../hooks/useCollectionDetails';
import CreateRuntimeEntityFlow from './CreateRuntimeEntityFlow';

const mockAddCollection = jest.fn();

jest.mock('@backstage/frontend-plugin-api', () => ({
  ...jest.requireActual('../testUtils').frontendPluginApiMock(),
  useApi: () => ({ addCollection: mockAddCollection }),
}));

const COLLECTION_URL = 'https://github.com/o/r/tree/main/orders';

const entity = (kind: string, name: string): Entity => ({
  apiVersion: 'backstage.io/v1alpha1',
  kind,
  metadata: { name },
});

const details: CollectionDetails = {
  name: 'orders',
  title: 'Orders',
  owner: entity('Group', 'team'),
  partOf: [entity('API', 'orders-api')],
};

const created = {
  name: 'orders',
  title: 'Orders',
  namespace: 'default',
  entityRef: 'bruno:default/orders',
  url: COLLECTION_URL,
};

const renderFlow = () => {
  const onBack = jest.fn();
  const onCreated = jest.fn();
  render(
    <CreateRuntimeEntityFlow
      collectionUrl={COLLECTION_URL}
      collectionDetails={details}
      onBack={onBack}
      onCreated={onCreated}
    />,
  );
  return { onBack, onCreated };
};

const button = (name: string | RegExp) => screen.getByRole('button', { name });

const submit = () =>
  act(async () => {
    fireEvent.click(button('Create Bruno Entity'));
  });

describe('CreateRuntimeEntityFlow', () => {
  beforeEach(() => {
    mockAddCollection.mockReset();
  });

  it('creates the entity and reports it', async () => {
    mockAddCollection.mockResolvedValue(created);
    const { onCreated } = renderFlow();
    await submit();
    expect(mockAddCollection).toHaveBeenCalledWith({
      name: 'orders',
      title: 'Orders',
      url: COLLECTION_URL,
      owner: 'group:default/team',
      partOf: ['api:default/orders-api'],
    });
    expect(onCreated).toHaveBeenCalledWith(created);
  });

  it('shows a failure and lets the user retry', async () => {
    mockAddCollection.mockRejectedValue(new Error('name taken'));
    const { onCreated } = renderFlow();
    await submit();
    expect(
      screen.getByText('Could not create the Bruno entity: name taken'),
    ).toBeInTheDocument();
    expect(onCreated).not.toHaveBeenCalled();
    expect(button('Create Bruno Entity')).toBeEnabled();
  });

  it('shows progress while the entity is created', async () => {
    let resolve: (value: unknown) => void = () => {};
    mockAddCollection.mockReturnValue(new Promise(r => (resolve = r)));
    renderFlow();
    await submit();
    expect(button(/Creating Bruno entity/)).toBeDisabled();
    expect(button('Back')).toBeDisabled();
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    await act(async () => resolve(created));
  });

  it('offers no download', () => {
    renderFlow();
    expect(screen.queryByRole('button', { name: 'Download' })).toBeNull();
  });

  it('goes back', () => {
    const { onBack } = renderFlow();
    fireEvent.click(button('Back'));
    expect(onBack).toHaveBeenCalled();
  });
});
