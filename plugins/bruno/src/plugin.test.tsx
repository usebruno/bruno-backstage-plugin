import { screen } from '@testing-library/react';
import {
  discoveryApiRef,
  fetchApiRef,
  type DiscoveryApi,
  type FetchApi,
} from '@backstage/core-plugin-api';
import { renderInTestApp } from '@backstage/test-utils';
import { Route, Routes } from 'react-router-dom';
import {
  AddBrunoEntityPage,
  BrunoDashboardPage,
  EntityBrunoApiCollectionsContent,
  EntityBrunoCollectionContent,
  EntityBrunoCollectionInfoCard,
  EntityBrunoCollectionsCard,
  EntityBrunoDeleteCollectionDialog,
  EntityBrunoEditCollectionDialog,
  EntityBrunoRelatedApisCard,
  brunoPlugin,
} from './plugin';
import { brunoApiRef } from './api/BrunoApi';
import { BrunoClient } from './api/BrunoClient';
import {
  addBrunoEntityRouteRef,
  brunoDashboardRouteRef,
  catalogIndexRouteRef,
} from './routes';

jest.mock('./components/BrunoDashboardPage', () => ({
  __esModule: true,
  default: () => null,
  LegacyBrunoDashboardPage: () => <div data-testid="stub-legacy-dashboard" />,
}));
jest.mock('./components/AddBrunoEntityPage', () => ({
  __esModule: true,
  default: () => null,
  LegacyAddBrunoEntityPage: () => <div data-testid="stub-legacy-add" />,
}));
jest.mock('./components/BrunoCard', () => ({
  __esModule: true,
  default: () => <div data-testid="stub-collections-card" />,
}));
jest.mock('./components/BrunoCollectionInfoCard', () => ({
  __esModule: true,
  default: () => <div data-testid="stub-collection-info-card" />,
}));
jest.mock('./components/RelatedApisCard', () => ({
  __esModule: true,
  default: () => <div data-testid="stub-related-apis-card" />,
}));
jest.mock('./components/BrunoCollectionContent', () => ({
  __esModule: true,
  default: () => <div data-testid="stub-collection-content" />,
}));
jest.mock('./components/ApiCollections', () => ({
  __esModule: true,
  default: () => <div data-testid="stub-api-collections" />,
}));
jest.mock('./components/LegacyCollectionDialogs', () => ({
  EditCollectionDialogFromContext: ({ open }: { open: boolean }) => (
    <div data-testid="stub-edit-dialog" data-open={String(open)} />
  ),
  DeleteCollectionDialogFromContext: ({ open }: { open: boolean }) => (
    <div data-testid="stub-delete-dialog" data-open={String(open)} />
  ),
}));

describe('brunoPlugin', () => {
  it('registers the plugin with the bruno id', () => {
    expect(brunoPlugin.getId()).toBe('bruno');
  });

  it('exposes the dashboard and add routes', () => {
    expect(brunoPlugin.routes).toEqual({
      brunoDashboard: brunoDashboardRouteRef,
      addBrunoEntity: addBrunoEntityRouteRef,
    });
  });

  it('exposes the catalog index external route', () => {
    expect(brunoPlugin.externalRoutes).toEqual({
      catalogIndex: catalogIndexRouteRef,
    });
  });

  it('provides the Bruno API factory', () => {
    const factory = Array.from(brunoPlugin.getApis()).find(
      f => f.api === brunoApiRef,
    )!;
    expect(factory.deps).toEqual({
      discoveryApi: discoveryApiRef,
      fetchApi: fetchApiRef,
    });
    const client = factory.factory({
      discoveryApi: {} as DiscoveryApi,
      fetchApi: {} as FetchApi,
    });
    expect(client).toBeInstanceOf(BrunoClient);
  });

  it('renders the legacy dashboard page at its route', async () => {
    await renderInTestApp(
      <Routes>
        <Route path="/bruno" element={<BrunoDashboardPage />} />
      </Routes>,
      { routeEntries: ['/bruno'] },
    );
    expect(
      await screen.findByTestId('stub-legacy-dashboard'),
    ).toBeInTheDocument();
  });

  it('renders the legacy add page at its route', async () => {
    await renderInTestApp(
      <Routes>
        <Route path="/bruno/add" element={<AddBrunoEntityPage />} />
      </Routes>,
      { routeEntries: ['/bruno/add'] },
    );
    expect(await screen.findByTestId('stub-legacy-add')).toBeInTheDocument();
  });

  it.each([
    [
      'EntityBrunoCollectionsCard',
      EntityBrunoCollectionsCard,
      'stub-collections-card',
    ],
    [
      'EntityBrunoCollectionInfoCard',
      EntityBrunoCollectionInfoCard,
      'stub-collection-info-card',
    ],
    [
      'EntityBrunoRelatedApisCard',
      EntityBrunoRelatedApisCard,
      'stub-related-apis-card',
    ],
    [
      'EntityBrunoCollectionContent',
      EntityBrunoCollectionContent,
      'stub-collection-content',
    ],
    [
      'EntityBrunoApiCollectionsContent',
      EntityBrunoApiCollectionsContent,
      'stub-api-collections',
    ],
  ])('%s renders its component', async (_name, Ext, testId) => {
    await renderInTestApp(<Ext />);
    expect(await screen.findByTestId(testId)).toBeInTheDocument();
  });

  it.each([
    [
      'EntityBrunoEditCollectionDialog',
      EntityBrunoEditCollectionDialog,
      'stub-edit-dialog',
    ],
    [
      'EntityBrunoDeleteCollectionDialog',
      EntityBrunoDeleteCollectionDialog,
      'stub-delete-dialog',
    ],
  ])(
    '%s renders its context dialog with the given props',
    async (_name, Ext, testId) => {
      await renderInTestApp(<Ext open onClose={jest.fn()} />);
      expect(await screen.findByTestId(testId)).toHaveAttribute(
        'data-open',
        'true',
      );
    },
  );
});
