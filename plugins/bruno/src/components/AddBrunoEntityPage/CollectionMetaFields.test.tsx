import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { Entity } from '@backstage/catalog-model';
import { CatalogOptions } from '../../hooks/useCatalogOptions';
import { CollectionDetailsState } from '../../hooks/useCollectionDetails';
import CollectionMetaFields from './CollectionMetaFields';

const mockAutocomplete = jest.fn();
const mockUseCatalogOptions = jest.fn();
const mockGetEntityByRef = jest.fn();
const mockCatalogApi = { getEntityByRef: mockGetEntityByRef };
let mockOptions: Record<string, CatalogOptions>;

jest.mock('../../hooks/useCatalogOptions', () => ({
  __esModule: true,
  default: (kinds: string[], term: string) => {
    mockUseCatalogOptions(kinds.join(','), term);
    return mockOptions[kinds.join(',')];
  },
}));

jest.mock('@backstage/frontend-plugin-api', () => ({
  useApi: () => mockCatalogApi,
}));

jest.mock('@backstage/plugin-catalog-react', () => ({
  catalogApiRef: {},
  entityPresentationSnapshot: (entity: Entity) => ({
    primaryTitle: `${entity.kind}:${entity.metadata.name}`,
  }),
  CatalogAutocomplete: (props: { name: string; label: string }) => {
    mockAutocomplete(props);
    return <div>{props.label}</div>;
  },
}));

const entity = (kind: string, name: string, title?: string): Entity => ({
  apiVersion: 'backstage.io/v1alpha1',
  kind,
  metadata: { name, ...(title && { title }) },
});

const ordersApi = entity('API', 'orders', 'Orders API');
const paymentsApi = entity('API', 'payments');
const team = entity('Group', 'team');

const makeDetails = (
  overrides: Partial<CollectionDetailsState> = {},
): CollectionDetailsState => ({
  name: 'orders',
  title: 'Orders',
  partOf: [],
  owner: team,
  setName: jest.fn(),
  setTitle: jest.fn(),
  setPartOf: jest.fn(),
  setOwner: jest.fn(),
  reset: jest.fn(),
  ...overrides,
});

const autocomplete = (name: string) =>
  mockAutocomplete.mock.calls
    .map(([props]) => props)
    .filter(props => props.name === name)
    .pop();

const renderFields = (
  details: CollectionDetailsState,
  extra: { initialPartOf?: string } = {},
) => {
  const onBack = jest.fn();
  const onNext = jest.fn();
  render(
    <CollectionMetaFields
      collectionDetails={details}
      onBack={onBack}
      onNext={onNext}
      {...extra}
    />,
  );
  return { onBack, onNext };
};

describe('CollectionMetaFields', () => {
  beforeEach(() => {
    mockAutocomplete.mockClear();
    mockUseCatalogOptions.mockClear();
    mockGetEntityByRef.mockReset();
    mockOptions = {
      API: { entities: [ordersApi, paymentsApi], loading: false },
      'Group,User': { entities: [team], loading: false },
    };
  });

  it('shows the current name and title', () => {
    renderFields(makeDetails());
    expect(screen.getByLabelText(/Entity name/)).toHaveValue('orders');
    expect(screen.getByLabelText(/Display title/)).toHaveValue('Orders');
  });

  it('forwards edits to the details', () => {
    const details = makeDetails();
    renderFields(details);
    fireEvent.change(screen.getByLabelText(/Entity name/), {
      target: { value: 'orders-v2' },
    });
    fireEvent.change(screen.getByLabelText(/Display title/), {
      target: { value: 'Orders v2' },
    });
    expect(details.setName).toHaveBeenCalledWith('orders-v2');
    expect(details.setTitle).toHaveBeenCalledWith('Orders v2');
  });

  it('continues when the name, title and owner are valid', () => {
    const { onNext } = renderFields(makeDetails());
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(onNext).toHaveBeenCalled();
  });

  it.each([
    ['an invalid name', { name: 'bad name' }],
    ['an empty name', { name: '' }],
    ['an empty title', { title: ' ' }],
    ['no owner', { owner: null }],
  ])('blocks Next for %s', (_label, overrides) => {
    renderFields(makeDetails(overrides));
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  });

  it('shows the name error once a name is typed', () => {
    renderFields(makeDetails({ name: 'bad name' }));
    expect(screen.getByText(/Use up to 63 letters/)).toBeInTheDocument();
  });

  it('shows the title error', () => {
    renderFields(makeDetails({ title: '' }));
    expect(
      screen.getByText('A display title is required.'),
    ).toBeInTheDocument();
  });

  it('marks the owner as required', () => {
    renderFields(makeDetails());
    expect(autocomplete('owner')).toMatchObject({
      label: 'Owner',
      TextFieldProps: { required: true },
    });
  });

  it('goes back', () => {
    const { onBack } = renderFields(makeDetails());
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(onBack).toHaveBeenCalled();
  });

  it('offers the loaded APIs and groups with readable labels', () => {
    renderFields(makeDetails({ owner: null }));
    const apis = autocomplete('part-of');
    expect(apis.options).toEqual([ordersApi, paymentsApi]);
    expect(autocomplete('owner').options).toEqual([team]);
    expect(apis.getOptionLabel(ordersApi)).toBe('Orders API');
    expect(apis.getOptionLabel(paymentsApi)).toBe('API:payments');
    expect(apis.getOptionSelected(ordersApi, { ...ordersApi })).toBe(true);
    expect(apis.getOptionSelected(ordersApi, paymentsApi)).toBe(false);
  });

  it('offers users as owners, labelled by display name', () => {
    const jane: Entity = {
      ...entity('User', 'jane'),
      spec: { profile: { displayName: 'Jane Doe' } },
    };
    const bob = entity('User', 'bob');
    mockOptions['Group,User'] = { entities: [team, jane, bob], loading: false };
    renderFields(makeDetails({ owner: null }));
    const owner = autocomplete('owner');
    expect(owner.options).toEqual([team, jane, bob]);
    expect(owner.getOptionLabel(jane)).toBe('Jane Doe');
    expect(owner.getOptionLabel(bob)).toBe('User:bob');
    expect(mockUseCatalogOptions).toHaveBeenCalledWith('Group,User', '');
  });

  it('stores the selections', () => {
    const details = makeDetails();
    renderFields(details);
    autocomplete('part-of').onChange({}, [ordersApi]);
    autocomplete('owner').onChange({}, team);
    autocomplete('owner').onChange({}, null);
    expect(details.setPartOf).toHaveBeenCalledWith([ordersApi]);
    expect(details.setOwner).toHaveBeenNthCalledWith(1, team);
    expect(details.setOwner).toHaveBeenNthCalledWith(2, null);
  });

  it('keeps the APIs picker open while selecting several', () => {
    renderFields(makeDetails());
    expect(autocomplete('part-of')).toMatchObject({
      multiple: true,
      disableCloseOnSelect: true,
    });
  });

  it('searches each picker with the text typed into it', () => {
    renderFields(makeDetails());
    act(() => autocomplete('part-of').onInputChange({}, 'pay', 'input'));
    expect(mockUseCatalogOptions).toHaveBeenLastCalledWith('Group,User', '');
    expect(mockUseCatalogOptions).toHaveBeenCalledWith('API', 'pay');
    act(() => autocomplete('owner').onInputChange({}, 'te', 'input'));
    expect(mockUseCatalogOptions).toHaveBeenLastCalledWith('Group,User', 'te');
  });

  it('clears the search once an option is picked', () => {
    renderFields(makeDetails());
    act(() => autocomplete('owner').onInputChange({}, 'te', 'input'));
    act(() => autocomplete('owner').onInputChange({}, 'team', 'reset'));
    expect(mockUseCatalogOptions).toHaveBeenLastCalledWith('Group,User', '');
  });

  it('shows the server results without filtering them again', () => {
    renderFields(makeDetails());
    expect(autocomplete('part-of').filterOptions([paymentsApi])).toEqual([
      paymentsApi,
    ]);
  });

  it('leaves selected entities out of the options', () => {
    renderFields(makeDetails({ partOf: [ordersApi], owner: team }));
    expect(autocomplete('part-of').options).toEqual([paymentsApi]);
    expect(autocomplete('owner').options).toEqual([]);
  });

  it('shows the pickers as loading', () => {
    mockOptions = {
      API: { entities: [], loading: true },
      'Group,User': { entities: [], loading: true },
    };
    renderFields(makeDetails({ owner: null }));
    expect(autocomplete('part-of')).toMatchObject({
      loading: true,
      options: [],
    });
    expect(autocomplete('owner')).toMatchObject({
      loading: true,
      options: [],
    });
  });

  it('reports picker load failures', () => {
    mockOptions = {
      API: { entities: [], loading: false, error: 'Forbidden' },
      'Group,User': { entities: [], loading: false, error: 'Timeout' },
    };
    renderFields(makeDetails());
    expect(
      screen.getByText('Could not load API entities: Forbidden'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Could not load owners: Timeout'),
    ).toBeInTheDocument();
  });

  it('preselects the API from the partOf parameter', async () => {
    mockGetEntityByRef.mockResolvedValue(ordersApi);
    const details = makeDetails();
    renderFields(details, { initialPartOf: 'api:default/orders' });
    await waitFor(() =>
      expect(details.setPartOf).toHaveBeenCalledWith([ordersApi]),
    );
    expect(mockGetEntityByRef).toHaveBeenCalledWith('api:default/orders');
  });

  it('keeps an existing selection over the partOf parameter', () => {
    const details = makeDetails({ partOf: [paymentsApi] });
    renderFields(details, { initialPartOf: 'api:default/orders' });
    expect(mockGetEntityByRef).not.toHaveBeenCalled();
  });

  it.each([
    ['matches no entity', undefined],
    ['is not an API', team],
  ])('ignores a partOf parameter that %s', async (_label, found) => {
    mockGetEntityByRef.mockResolvedValue(found);
    const details = makeDetails();
    renderFields(details, { initialPartOf: 'group:default/team' });
    await waitFor(() => expect(mockGetEntityByRef).toHaveBeenCalled());
    await act(async () => {});
    expect(details.setPartOf).not.toHaveBeenCalled();
  });

  it('ignores a failed partOf lookup', async () => {
    mockGetEntityByRef.mockRejectedValue(new Error('Forbidden'));
    const details = makeDetails();
    renderFields(details, { initialPartOf: 'api:default/orders' });
    await waitFor(() => expect(mockGetEntityByRef).toHaveBeenCalled());
    await act(async () => {});
    expect(details.setPartOf).not.toHaveBeenCalled();
  });
});
