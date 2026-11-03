# Bruno Backstage Legacy Frontend App

A second frontend for the Bruno Backstage demo, built on Backstage's legacy frontend system. It
exists to show the Bruno frontend plugin wired through its legacy exports, alongside the
[new frontend system app](../app/README.md).

This package is **private and never published**. It was generated from the Backstage 1.54.0
`create-app` legacy template, with the Bruno wiring added on top.

## Running

From the repository root:

```sh
yarn start:legacy        # legacy frontend and backend together
yarn start:legacy-app    # legacy frontend only, for when a backend is already running
```

The app is served at http://localhost:3010 and expects the backend at http://localhost:7007. Both
load `app-config.yaml` and then `app-config.legacy.yaml`, which only overrides `app.baseUrl`, so the
backend lets this app frame the collection docs.

`yarn start:legacy-app` against a backend started with `yarn start` leaves the backend's
`app.baseUrl` on port 3000, so the Collection tab's docs are blocked in this app. Sign-in still works,
because `app-config.yaml` lists http://localhost:3010 in `auth.experimentalExtraAllowedOrigins`.

## How the Bruno plugin is wired

Everything comes from the root export of `@usebruno/backstage-plugin-bruno`:

| File                                    | Bruno exports used                                                                                                                                                                                                                                                                                                                                      |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/App.tsx`                           | `BrunoDashboardPage` at `/bruno`, `AddBrunoEntityPage` at `/bruno/add`, `BrunoKindIcon` as the `kind:bruno` app icon                                                                                                                                                                                                                                    |
| `src/apis.ts`                           | `BrunoKindIcon` in the `entityPresentationApiRef` factory                                                                                                                                                                                                                                                                                               |
| `src/components/Root/Root.tsx`          | `BrunoKindIcon` for the Bruno sidebar item                                                                                                                                                                                                                                                                                                              |
| `src/components/catalog/EntityPage.tsx` | `EntityBrunoCollectionsCard` and `EntityBrunoApiCollectionsContent` on API pages; `EntityBrunoCollectionInfoCard`, `EntityBrunoRelatedApisCard` and `EntityBrunoCollectionContent` on Bruno pages, chosen with `isBrunoEntity`; `EntityBrunoEditCollectionDialog` and `EntityBrunoDeleteCollectionDialog` behind the ⋮ menu items for `isUiBrunoEntity` |

## Testing

```sh
yarn test          # unit tests for this package
yarn lint          # lint this package
```

The Playwright end-to-end tests in `e2e-tests/` cover this app through the `legacy` target, served on
`http://localhost:7008` (`E2E_TARGETS=legacy yarn test:e2e`).
