import { screen } from '@testing-library/react';
import { Entity } from '@backstage/catalog-model';
import { coreExtensionData } from '@backstage/frontend-plugin-api';
import {
  createExtensionTester,
  renderInTestApp,
} from '@backstage/frontend-test-utils';
import {
  EntityCardBlueprint,
  EntityContentBlueprint,
  EntityContextMenuItemBlueprint,
} from '@backstage/plugin-catalog-react/alpha';
import { ORIGIN_ANNOTATION } from '@usebruno/backstage-plugin-bruno-common';
import { makeEntity } from '../components/testUtils';
import { addBrunoEntityRouteRef, brunoDashboardRouteRef } from '../routes';
import {
  addBrunoEntityPage,
  apiCollectionsContent,
  brunoCardExtension,
  brunoCollectionContent,
  brunoDashboardPage,
  collectionInfoCardExtension,
  deleteUiCollectionMenuItem,
  editUiCollectionMenuItem,
  relatedApisCardExtension,
} from '.';

jest.mock('../components/BrunoCard', () => ({
  __esModule: true,
  default: () => <div data-testid="stub-collections-card" />,
}));
jest.mock('../components/BrunoCollectionInfoCard', () => ({
  __esModule: true,
  default: () => <div data-testid="stub-collection-info-card" />,
}));
jest.mock('../components/RelatedApisCard', () => ({
  __esModule: true,
  default: () => <div data-testid="stub-related-apis-card" />,
}));
jest.mock('../components/BrunoCollectionContent', () => ({
  __esModule: true,
  default: () => <div data-testid="stub-collection-content" />,
}));
jest.mock('../components/ApiCollections', () => ({
  __esModule: true,
  default: () => <div data-testid="stub-api-collections" />,
}));
jest.mock('../components/BrunoDashboardPage', () => ({
  __esModule: true,
  default: () => <div data-testid="stub-dashboard-page" />,
}));
jest.mock('../components/AddBrunoEntityPage', () => ({
  __esModule: true,
  default: () => <div data-testid="stub-add-page" />,
}));

const api = makeEntity('API');
const bruno = makeEntity('Bruno');
const component = makeEntity('Component');
const uiBruno = makeEntity('Bruno', {
  annotations: { [ORIGIN_ANNOTATION]: 'ui' },
});
const descriptorBruno = makeEntity('Bruno', {
  annotations: { [ORIGIN_ANNOTATION]: 'descriptor' },
});

const matches = (
  filter: ((entity: Entity) => boolean) | undefined,
  entities: Entity[],
): Array<boolean | undefined> => entities.map(entity => filter?.(entity));

const cardFilter = EntityCardBlueprint.dataRefs.filterFunction;
const contentFilter = EntityContentBlueprint.dataRefs.filterFunction;
const menuItemFilter = EntityContextMenuItemBlueprint.dataRefs.filterFunction;

describe('bruno extensions', () => {
  it('collections card is a content card for APIs only', () => {
    expect(
      createExtensionTester(brunoCardExtension).get(
        EntityCardBlueprint.dataRefs.type,
      ),
    ).toBe('content');
    expect(
      matches(createExtensionTester(brunoCardExtension).get(cardFilter), [
        api,
        bruno,
        component,
      ]),
    ).toEqual([true, false, false]);
  });

  it('collection info card is a content card for Bruno only', () => {
    expect(
      createExtensionTester(collectionInfoCardExtension).get(
        EntityCardBlueprint.dataRefs.type,
      ),
    ).toBe('content');
    expect(
      matches(
        createExtensionTester(collectionInfoCardExtension).get(cardFilter),
        [api, bruno, component],
      ),
    ).toEqual([false, true, false]);
  });

  it('related APIs card is shown for Bruno only', () => {
    expect(
      matches(createExtensionTester(relatedApisCardExtension).get(cardFilter), [
        api,
        bruno,
        component,
      ]),
    ).toEqual([false, true, false]);
  });

  it('collection content is the Collection tab for Bruno', () => {
    const subject = createExtensionTester(brunoCollectionContent);
    expect(subject.get(coreExtensionData.routePath)).toBe('/collection');
    expect(subject.get(EntityContentBlueprint.dataRefs.title)).toBe(
      'Collection',
    );
    expect(
      matches(
        createExtensionTester(brunoCollectionContent).get(contentFilter),
        [api, bruno, component],
      ),
    ).toEqual([false, true, false]);
  });

  it('API collections content is the Collection tab for APIs', () => {
    const subject = createExtensionTester(apiCollectionsContent);
    expect(subject.get(coreExtensionData.routePath)).toBe('/collection');
    expect(subject.get(EntityContentBlueprint.dataRefs.title)).toBe(
      'Collection',
    );
    expect(
      matches(createExtensionTester(apiCollectionsContent).get(contentFilter), [
        api,
        bruno,
        component,
      ]),
    ).toEqual([true, false, false]);
  });

  it('dashboard page is mounted at /bruno', () => {
    const subject = createExtensionTester(brunoDashboardPage);
    expect(subject.get(coreExtensionData.routePath)).toBe('/bruno');
    expect(subject.get(coreExtensionData.routeRef)).toBe(
      brunoDashboardRouteRef,
    );
  });

  it('add page is mounted at /bruno/add', () => {
    const subject = createExtensionTester(addBrunoEntityPage);
    expect(subject.get(coreExtensionData.routePath)).toBe('/bruno/add');
    expect(subject.get(coreExtensionData.routeRef)).toBe(
      addBrunoEntityRouteRef,
    );
  });

  it.each([
    [
      'edit',
      () => createExtensionTester(editUiCollectionMenuItem).get(menuItemFilter),
    ],
    [
      'delete',
      () =>
        createExtensionTester(deleteUiCollectionMenuItem).get(menuItemFilter),
    ],
  ])(
    '%s menu item is shown only for UI-origin Bruno entities',
    (_label, filter) => {
      expect(matches(filter(), [uiBruno, descriptorBruno, bruno, api])).toEqual(
        [true, false, false, false],
      );
    },
  );

  it.each([
    [
      'collections card',
      () => createExtensionTester(brunoCardExtension).reactElement(),
      'stub-collections-card',
    ],
    [
      'collection info card',
      () => createExtensionTester(collectionInfoCardExtension).reactElement(),
      'stub-collection-info-card',
    ],
    [
      'related APIs card',
      () => createExtensionTester(relatedApisCardExtension).reactElement(),
      'stub-related-apis-card',
    ],
    [
      'collection content',
      () => createExtensionTester(brunoCollectionContent).reactElement(),
      'stub-collection-content',
    ],
    [
      'API collections content',
      () => createExtensionTester(apiCollectionsContent).reactElement(),
      'stub-api-collections',
    ],
    [
      'dashboard page',
      () => createExtensionTester(brunoDashboardPage).reactElement(),
      'stub-dashboard-page',
    ],
    [
      'add page',
      () => createExtensionTester(addBrunoEntityPage).reactElement(),
      'stub-add-page',
    ],
  ])('the %s loader renders its component', async (_label, element, testId) => {
    renderInTestApp(element());
    expect(await screen.findByTestId(testId)).toBeInTheDocument();
  });
});
