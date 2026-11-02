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

The app is served at http://localhost:3010 and expects the backend at http://localhost:7007. It
loads `app-config.yaml` and then `app-config.legacy.yaml`, which only overrides `app.baseUrl`. The
backend allows CORS from both port 3000 and port 3010, so this app and the new frontend system app
can run against the same backend at the same time.

The backend only loads `app-config.yaml`, so its `app.baseUrl` stays on port 3000. To let this app
work against it, `app-config.yaml` also lists http://localhost:3010 in:

- `bruno.extraAllowedOrigins`, so the backend lets this app frame the collection docs iframe and
  send it theme changes.
- `auth.experimentalExtraAllowedOrigins`, so OAuth sign-in (GitHub, GitLab, Bitbucket) works from
  this app. Guest sign-in works without it.

## How the Bruno plugin is wired

Everything comes from the root export of `@usebruno/backstage-plugin-bruno`:

| File                                    | Bruno exports used                                                                                                                                                                                                                                                                                                     |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/App.tsx`                           | `BrunoDashboardPage` at `/bruno`, `AddBrunoEntityPage` at `/bruno/add`, `BrunoKindIcon` as the `kind:bruno` app icon, `BrunoIconColor` as the `bruno` app icon                                                                                                                                                         |
| `src/apis.ts`                           | `BrunoKindIcon` in the `entityPresentationApiRef` factory                                                                                                                                                                                                                                                              |
| `src/components/Root/Root.tsx`          | `BrunoKindIcon` for the Bruno sidebar item                                                                                                                                                                                                                                                                             |
| `src/components/catalog/EntityPage.tsx` | `EntityBrunoCollectionsCard` and `EntityBrunoApiCollectionsContent` on API pages; `EntityBrunoRelatedApisCard` and `EntityBrunoCollectionContent` on Bruno pages, chosen with `isBrunoEntity`; `EntityBrunoEditCollectionDialog` and `EntityBrunoDeleteCollectionDialog` behind the ⋮ menu items for `isUiBrunoEntity` |

## Testing

```sh
yarn test          # unit tests for this package
yarn lint          # lint this package
```

The Playwright end-to-end tests in `e2e-tests/` run against the new frontend system app and do not
cover this app.
