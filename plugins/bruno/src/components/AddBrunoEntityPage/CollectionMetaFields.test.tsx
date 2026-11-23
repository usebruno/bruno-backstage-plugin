import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { Entity } from '@backstage/catalog-model';
import { CatalogOptions } from '../../hooks/useCatalogOptions';
import { CollectionDetailsState } from '../../hooks/useCollectionDetails';
import CollectionMetaFields from './CollectionMetaFields';

const mockAutocomplete = jest.fn();
const mockUseCatalogOptions = jest.fn();
let mockOptions: Record<string, CatalogOptions>;

jest.mock('../../hooks/useCatalogOptions', () => ({
  __esModule: true,
  default: (kinds: string[], term: string) => {
    mockUseCatalogOptions(kinds.join(','), term);
    return mockOptions[kinds.join(',')];
  },
}));

jest.mock('@backstage/plugin-catalog-react', () => ({
  entityPresentationSnapshot: (entity: Entity) => ({
    primaryTitle: `${entity.kind}:${entity.metadata.name}`,
  }),
}));

jest.mock('@material-ui/lab', () => ({
  Autocomplete: (props: {
    id: string;
    renderInput: (params: object) => JSX.Element;
  }) => {
    mockAutocomplete(props);
    return props.renderInput({
      id: props.id,
      InputProps: {},
      inputProps: {},
    });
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
    .filter(props => props.id === `bruno-collection-${name}`)
    .pop();

const nameField = () =>
  within(screen.getByTestId('bruno-fields-name')).getByRole('textbox');
const titleField = () =>
  within(screen.getByTestId('bruno-fields-title')).getByRole('textbox');
const nextButton = () => screen.getByTestId('bruno-add-describe-next');

const renderFields = (details: CollectionDetailsState) => {
  const onBack = jest.fn();
  const onNext = jest.fn();
  render(
    <CollectionMetaFields
      collectionDetails={details}
      onBack={onBack}
      onNext={onNext}
    />,
  );
  return { onBack, onNext };
};

describe('CollectionMetaFields', () => {
  beforeEach(() => {
    mockAutocomplete.mockClear();
    mockUseCatalogOptions.mockClear();
    mockOptions = {
      API: { entities: [ordersApi, paymentsApi], loading: false },
      'Group,User': { entities: [team], loading: false },
    };
  });

  it('shows the current name and title', () => {
    renderFields(makeDetails());
    expect(nameField()).toHaveValue('orders');
    expect(titleField()).toHaveValue('Orders');
  });

  it('forwards edits to the details', () => {
    const details = makeDetails();
    renderFields(details);
    fireEvent.change(nameField(), {
      target: { value: 'orders-v2' },
    });
    fireEvent.change(titleField(), {
      target: { value: 'Orders v2' },
    });
    expect(details.setName).toHaveBeenCalledWith('orders-v2');
    expect(details.setTitle).toHaveBeenCalledWith('Orders v2');
  });

  it('continues when the name, title and owner are valid', () => {
    const { onNext } = renderFields(makeDetails());
    fireEvent.click(nextButton());
    expect(onNext).toHaveBeenCalled();
  });

  it.each([
    ['an invalid name', { name: 'bad name' }],
    ['an empty name', { name: '' }],
    ['an empty title', { title: ' ' }],
    ['no owner', { owner: null }],
  ])('blocks Next for %s', (_label, overrides) => {
    renderFields(makeDetails(overrides));
    expect(nextButton()).toBeDisabled();
  });

  it('shows the name error once a name is typed', () => {
    renderFields(makeDetails({ name: 'bad name' }));
    expect(screen.getByTestId('bruno-fields-name')).toHaveTextContent(
      /Use up to 63 letters/,
    );
  });

  it('shows the name helper for an empty name', () => {
    renderFields(makeDetails({ name: '' }));
    expect(screen.getByTestId('bruno-fields-name')).toHaveTextContent(
      'Permanent: renaming the entity later creates a new one.',
    );
  });

  it('shows the title error', () => {
    renderFields(makeDetails({ title: '' }));
    expect(screen.getByTestId('bruno-fields-title')).toHaveTextContent(
      'A display title is required.',
    );
  });

  it('marks the owner as required', () => {
    renderFields(makeDetails());
    expect(screen.getByRole('textbox', { name: /Owner/ })).toBeRequired();
    expect(
      screen.getByRole('textbox', { name: /Part of \(APIs\)/ }),
    ).not.toBeRequired();
  });

  it('goes back', () => {
    const { onBack } = renderFields(makeDetails());
    fireEvent.click(screen.getByTestId('bruno-add-describe-back'));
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

  it('keeps selected entities in the options once and hides them in the dropdown', () => {
    const otherApi = entity('API', 'other');
    mockOptions = {
      API: { entities: [{ ...ordersApi }, paymentsApi], loading: false },
      'Group,User': { entities: [{ ...team }], loading: false },
    };
    renderFields(makeDetails({ partOf: [ordersApi, otherApi], owner: team }));
    expect(autocomplete('part-of').options).toEqual([
      ordersApi,
      otherApi,
      paymentsApi,
    ]);
    expect(autocomplete('owner').options).toEqual([team]);
    expect(autocomplete('part-of').filterSelectedOptions).toBe(true);
    expect(autocomplete('owner').filterSelectedOptions).toBe(true);
  });

  it('adds a selected owner missing from the server results', () => {
    const otherTeam = entity('Group', 'other');
    renderFields(makeDetails({ owner: otherTeam }));
    expect(autocomplete('owner').options).toEqual([otherTeam, team]);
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
    expect(screen.getByTestId('bruno-fields-part-of-hint')).toHaveTextContent(
      'Could not load API entities: Forbidden',
    );
    expect(screen.getByTestId('bruno-fields-owner-hint')).toHaveTextContent(
      'Could not load owners: Timeout',
    );
  });
});
