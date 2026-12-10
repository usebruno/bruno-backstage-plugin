# @usebruno/backstage-plugin-bruno

Frontend plugin that brings [Bruno](https://www.usebruno.com) API collections into the Backstage
catalog. Collections are catalog entities of kind `Bruno`, served by
[`@usebruno/backstage-plugin-bruno-backend`](https://github.com/usebruno/bruno-backstage-plugin/blob/main/plugins/bruno-backend/README.md).

The plugin supports both the [new frontend system](https://backstage.io/docs/frontend-system/) and
the old (legacy) frontend system. The [bruno-backstage-plugin](https://github.com/usebruno/bruno-backstage-plugin) repository has a
complete Backstage app with both plugins installed that you can refer to.

You can try the plugin live at [backstage.usebruno.com](https://backstage.usebruno.com), and the full documentation is in the [Bruno docs](https://docs.usebruno.com/integrations/backstage/overview).

## Features

- **Bruno dashboard** (`/bruno`): lists every Bruno collection in the catalog.
- **Add Bruno collection** (`/bruno/add`): registers a collection from a repository URL, either
  through a pull request or, when runtime writes are enabled and the user holds the
  `bruno.collection.create` permission, directly.
- **API entity page**: a card listing the collections linked to the API, and a **Collection** tab
  that renders them.
- **Bruno entity page**: a **Bruno** card with an **Open in Bruno** button and the collection
  docs, a card with the related APIs, a **Collection** tab that renders the
  collection, and **Edit** and **Delete** in the entity ⋮ menu for collections created in the UI.
- **Bruno kind icon**: used for `Bruno` entities across the catalog.

The **Collection** tab places its full screen button at the end of the entity tab row. It finds the
row by inspecting the page, and supports the stock `EntityLayout` in both frontend systems. With a
custom entity header layout or custom tabs, or when the row is too narrow to hold the button, the
button shows in a toolbar above the collection instead.

## Prerequisites

- The backend plugin and its catalog module are installed. See the
  [backend README](https://github.com/usebruno/bruno-backstage-plugin/blob/main/plugins/bruno-backend/README.md):

  ```ts
  // packages/backend/src/index.ts
  import { catalogModuleBruno } from '@usebruno/backstage-plugin-bruno-backend';

  backend.add(import('@usebruno/backstage-plugin-bruno-backend'));
  backend.add(catalogModuleBruno);
  ```

- The catalog accepts the `Bruno` kind:

  ```yaml
  # app-config.yaml
  catalog:
    rules:
      - allow: [Component, System, API, Resource, Location, Bruno]
  ```

- The app imports the Backstage UI stylesheet, which the plugin's components depend on:

  ```ts
  // packages/app/src/index.tsx
  import '@backstage/ui/css/styles.css';
  ```

## Installation

```sh
# From your Backstage root directory
yarn --cwd packages/app add @usebruno/backstage-plugin-bruno
```

The plugin supports Backstage 1.51 and later. The Backstage frontend libraries, especially those of the new frontend system, change quickly between releases. If the plugin pinned its own versions, your app would often end up with a second copy of a package next to its own, and the plugin and the app would no longer share the same contexts and extensions, which breaks the app. Using peer dependencies instead lets the plugin use the versions your app already has, so your app has to install them:

| Package                              | Version                            |
| ------------------------------------ | ---------------------------------- |
| `@backstage/core-components`         | `^0.18.10`                         |
| `@backstage/core-plugin-api`         | `^1.12.6`                          |
| `@backstage/frontend-plugin-api`     | `^0.17.0 \|\| ^0.18.0 \|\| ^1.0.0` |
| `@backstage/integration-react`       | `^1.2.18`                          |
| `@backstage/plugin-app-react`        | `^0.2.3 \|\| ^0.3.0` (optional)    |
| `@backstage/plugin-auth-react`       | `^0.1.27`                          |
| `@backstage/plugin-catalog`          | `^2.0.5`                           |
| `@backstage/plugin-catalog-import`   | `^0.13.13`                         |
| `@backstage/plugin-catalog-react`    | `^3.0.0 \|\| ^4.0.0`               |
| `@backstage/plugin-permission-react` | `^0.5.1`                           |
| `@backstage/ui`                      | `^0.15.0` to `^0.20.0`             |
| `react`                              | `^18.0.0`                          |
| `react-router-dom`                   | `^6.30.2`                          |

An app created with `@backstage/create-app` already has most of them. Yarn lists any that are missing as peer dependency warnings when you install the plugin; add each one to `packages/app` at the version of your Backstage release, which you can find in the release manifest at `https://versions.backstage.io/v1/releases/<version>/manifest.json`, for example:

```sh
yarn --cwd packages/app add @backstage/plugin-auth-react@^0.1.27
```

Then follow the section for your app's frontend system.

## New Frontend System

The plugin is the default export of `@usebruno/backstage-plugin-bruno/alpha`. If your app enables
feature discovery (`app.packages` in `app-config.yaml`), installing the package is enough to load it:

```yaml
# app-config.yaml
app:
  packages: all
```

The same entry point exports two modules. Discovery only picks up default exports, so add them to
`createApp` yourself:

- `brunoAppModule` registers the `kind:bruno` icon.
- `brunoCatalogModule` overrides the catalog's entity presentation API so `Bruno` entities show the
  Bruno icon.

```tsx
// packages/app/src/App.tsx
import { createApp } from '@backstage/frontend-defaults';
import {
  brunoAppModule,
  brunoCatalogModule,
} from '@usebruno/backstage-plugin-bruno/alpha';

export default createApp({
  features: [brunoAppModule, brunoCatalogModule],
});
```

Without feature discovery, add the plugin to `features` as well:

```tsx
// packages/app/src/App.tsx
import { createApp } from '@backstage/frontend-defaults';
import brunoPlugin, {
  brunoAppModule,
  brunoCatalogModule,
} from '@usebruno/backstage-plugin-bruno/alpha';

export default createApp({
  features: [brunoPlugin, brunoAppModule, brunoCatalogModule],
});
```

`brunoCatalogModule` provides `api:catalog/entity-presentation`. If your app already overrides that
API, leave the module out and pass `kindIcons: { bruno: BrunoKindIcon }` to your own
`DefaultEntityPresentationApi.create` call.

### Extensions

All extensions are enabled by default.

| Extension id                                          | Where                       |
| ----------------------------------------------------- | --------------------------- |
| `page:bruno`                                          | `/bruno`                    |
| `page:bruno/add`                                      | `/bruno/add`                |
| `entity-card:bruno/collections`                       | API entity overview         |
| `entity-content:bruno/api-collection`                 | API entity, `/collection`   |
| `entity-card:bruno/collection-info`                   | Bruno entity overview       |
| `entity-card:bruno/related-apis`                      | Bruno entity overview       |
| `entity-content:bruno/collection`                     | Bruno entity, `/collection` |
| `entity-context-menu-item:bruno/edit-ui-collection`   | UI-created Bruno entities   |
| `entity-context-menu-item:bruno/delete-ui-collection` | UI-created Bruno entities   |
| `api:bruno/bruno`                                     | Bruno API client            |

You configure or disable them under `app.extensions`. Bruno entities have no TechDocs, so you may
also want to hide the TechDocs tab and link for them:

```yaml
# app-config.yaml
app:
  extensions:
    - entity-card:bruno/collections: false
    - entity-content:techdocs:
        config:
          filter:
            $not:
              kind: bruno
    - entity-icon-link:techdocs/read-docs:
        config:
          filter:
            $not:
              kind: bruno
```

### External routes

After a UI-created collection is deleted, the plugin redirects to `bruno.catalogIndex`. It defaults
to `catalog.catalogIndex`. You can bind it to another route. If no catalog index route exists, the
plugin redirects to `/`. See
[Binding external route refs](https://backstage.io/docs/frontend-system/architecture/routes#binding-external-route-refs).

```yaml
# app-config.yaml
app:
  routes:
    bindings:
      bruno.catalogIndex: <pluginId>.<routeName>
```

## Old Frontend System

If your Backstage app uses the old frontend system, you need to wire the plugin into your app
manually as outlined in this section. If you are on the new frontend system, you can skip this.
The `packages/app-legacy` app in the [bruno-backstage-plugin](https://github.com/usebruno/bruno-backstage-plugin) repository is a complete
working example.

Requirements:

- `@backstage/app-defaults` 1.7.9 or later. The edit and delete dialogs post toasts through
  `toastApiRef`, which this version forwards to the alert API. Render `<AlertDisplay />` so the
  toasts show up. The alert API shows only the toast title, not its description.
- The catalog import plugin is mounted (`CatalogImportPage`). It registers `catalogImportApiRef`,
  which the add page uses to open pull requests.
- `scmIntegrationsApiRef` is provided in `apis.ts`, as in the default app template.

1. Mount both pages and register the kind icon in `packages/app/src/App.tsx`. You must mount both
   routes, because each page links to the other.

   Bind `brunoPlugin.externalRoutes.catalogIndex` to the catalog index, where the plugin redirects
   after a UI-created collection is deleted. The old frontend system ignores the route's default
   target, so without the binding the plugin redirects to `/`. See
   [Binding external routes in the app](https://backstage.io/docs/plugins/composability#binding-external-routes-in-the-app).

   ```tsx
   import { createApp } from '@backstage/app-defaults';
   import { AlertDisplay } from '@backstage/core-components';
   import { FlatRoutes } from '@backstage/core-app-api';
   import { Route } from 'react-router-dom';
   import { catalogPlugin } from '@backstage/plugin-catalog';
   import { CatalogImportPage } from '@backstage/plugin-catalog-import';
   import {
     AddBrunoEntityPage,
     BrunoDashboardPage,
     BrunoKindIcon,
     brunoPlugin,
   } from '@usebruno/backstage-plugin-bruno';

   const app = createApp({
     apis,
     bindRoutes({ bind }) {
       bind(brunoPlugin.externalRoutes, {
         catalogIndex: catalogPlugin.routes.catalogIndex,
       });
     },
     icons: {
       'kind:bruno': BrunoKindIcon,
     },
     // ...
   });

   const routes = (
     <FlatRoutes>
       {/* ... */}
       <Route path="/catalog-import" element={<CatalogImportPage />} />
       <Route path="/bruno" element={<BrunoDashboardPage />} />
       <Route path="/bruno/add" element={<AddBrunoEntityPage />} />
     </FlatRoutes>
   );

   export default app.createRoot(
     <>
       <AlertDisplay />
       {/* ... */}
     </>,
   );
   ```

2. Give `Bruno` entities the Bruno icon in `packages/app/src/apis.ts`:

   ```ts
   import {
     AnyApiFactory,
     configApiRef,
     createApiFactory,
   } from '@backstage/core-plugin-api';
   import {
     ScmIntegrationsApi,
     scmIntegrationsApiRef,
   } from '@backstage/integration-react';
   import {
     catalogApiRef,
     entityPresentationApiRef,
   } from '@backstage/plugin-catalog-react';
   import { DefaultEntityPresentationApi } from '@backstage/plugin-catalog';
   import { BrunoKindIcon } from '@usebruno/backstage-plugin-bruno';

   export const apis: AnyApiFactory[] = [
     createApiFactory({
       api: scmIntegrationsApiRef,
       deps: { configApi: configApiRef },
       factory: ({ configApi }) => ScmIntegrationsApi.fromConfig(configApi),
     }),
     createApiFactory({
       api: entityPresentationApiRef,
       deps: { catalogApi: catalogApiRef },
       factory: ({ catalogApi }) =>
         DefaultEntityPresentationApi.create({
           catalogApi,
           kindIcons: { bruno: BrunoKindIcon },
         }),
     }),
   ];
   ```

3. Add the cards and tabs in `packages/app/src/components/catalog/EntityPage.tsx`. Mount the Bruno
   entity tab at `/collection`, because the collections card links to the Bruno entity's `/collection`.

   ```tsx
   import { ReactNode, useMemo, useState } from 'react';
   import DeleteIcon from '@material-ui/icons/Delete';
   import EditIcon from '@material-ui/icons/Edit';
   import { useAsyncEntity } from '@backstage/plugin-catalog-react';
   import {
     EntityBrunoApiCollectionsContent,
     EntityBrunoCollectionContent,
     EntityBrunoCollectionInfoCard,
     EntityBrunoCollectionsCard,
     EntityBrunoDeleteCollectionDialog,
     EntityBrunoEditCollectionDialog,
     EntityBrunoRelatedApisCard,
     isBrunoEntity,
     isUiBrunoEntity,
     useUiCollectionPermissions,
   } from '@usebruno/backstage-plugin-bruno';

   const apiPage = (
     <EntityLayout>
       <EntityLayout.Route path="/" title="Overview">
         <Grid container spacing={3}>
           {/* ... */}
           <Grid item md={6} xs={12}>
             <EntityBrunoCollectionsCard />
           </Grid>
         </Grid>
       </EntityLayout.Route>
       {/* ... */}
       <EntityLayout.Route path="/collection" title="Collection">
         <EntityBrunoApiCollectionsContent />
       </EntityLayout.Route>
     </EntityLayout>
   );

   const BrunoEntityLayout = ({ children }: { children?: ReactNode }) => {
     const { entity } = useAsyncEntity();
     const { canEdit, canDelete } = useUiCollectionPermissions(entity);
     const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null);
     const extraMenuItems = useMemo(() => {
       if (!entity || !isUiBrunoEntity(entity)) {
         return [];
       }
       return [
         ...(canEdit
           ? [
               {
                 title: 'Edit entity',
                 Icon: EditIcon,
                 onClick: () => setDialog('edit'),
               },
             ]
           : []),
         ...(canDelete
           ? [
               {
                 title: 'Delete entity',
                 Icon: DeleteIcon,
                 onClick: () => setDialog('delete'),
               },
             ]
           : []),
       ];
     }, [entity, canEdit, canDelete]);
     const close = () => setDialog(null);

     return (
       <>
         <EntityLayout
           UNSTABLE_extraContextMenuItems={extraMenuItems}
           UNSTABLE_contextMenuOptions={{
             disableUnregister: entity ? isUiBrunoEntity(entity) : false,
           }}
         >
           {children}
         </EntityLayout>
         <EntityBrunoEditCollectionDialog
           open={dialog === 'edit'}
           onClose={close}
         />
         <EntityBrunoDeleteCollectionDialog
           open={dialog === 'delete'}
           onClose={close}
         />
       </>
     );
   };

   const brunoPage = (
     <BrunoEntityLayout>
       <EntityLayout.Route path="/" title="Overview">
         <Grid container spacing={3}>
           <Grid item md={8} xs={12}>
             <Grid container spacing={3} direction="column">
               <Grid item>
                 <EntityBrunoCollectionInfoCard />
               </Grid>
               <Grid item>
                 <EntityBrunoRelatedApisCard />
               </Grid>
             </Grid>
           </Grid>
           <Grid item md={4} xs={12}>
             <Grid container spacing={3} direction="column">
               <Grid item>
                 <EntityAboutCard />
               </Grid>
               <Grid item>
                 <EntityLinksCard />
               </Grid>
             </Grid>
           </Grid>
         </Grid>
       </EntityLayout.Route>
       <EntityLayout.Route path="/collection" title="Collection">
         <EntityBrunoCollectionContent />
       </EntityLayout.Route>
     </BrunoEntityLayout>
   );

   export const entityPage = (
     <EntitySwitch>
       <EntitySwitch.Case if={isKind('api')} children={apiPage} />
       <EntitySwitch.Case if={isBrunoEntity} children={brunoPage} />
       {/* ... */}
     </EntitySwitch>
   );
   ```

   The old frontend system has no entity context-menu extension slot. Edit and Delete
   for collections created in the UI go into the entity ⋮ menu through `EntityLayout`'s
   `UNSTABLE_extraContextMenuItems`, with `EntityBrunoEditCollectionDialog` and
   `EntityBrunoDeleteCollectionDialog` rendered next to the layout. This is the pattern the
   [playlist](https://github.com/backstage/community-plugins/tree/main/workspaces/playlist/plugins/playlist#entity-pages)
   and [badges](https://github.com/backstage/community-plugins/tree/main/workspaces/badges/plugins/badges#usage)
   plugins document. `isUiBrunoEntity` matches those UI-created collections
   (`usebruno.com/origin: ui`). `useUiCollectionPermissions` returns `canEdit` and `canDelete`,
   which are true only when `bruno.allowRuntimeWrites` is on and the signed-in user holds
   `bruno.collection.update` or `bruno.collection.delete` for the entity; leave out the
   items it denies.

4. Add a sidebar item in `packages/app/src/components/Root/Root.tsx`:

   ```tsx
   import { BrunoKindIcon } from '@usebruno/backstage-plugin-bruno';

   <SidebarItem icon={BrunoKindIcon} to="bruno" text="Bruno" />;
   ```

## Configuration

| Key                             | Default             | Description                                                                                                      |
| ------------------------------- | ------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `bruno.allowRuntimeWrites`      | `false`             | Lets users create, edit and delete collections from the UI. When `false`, the add page only opens pull requests. |
| `catalog.import.entityFilename` | `catalog-info.yaml` | File name used for the descriptor in pull requests opened by the add page.                                       |

The backend reads the rest of the `bruno` config (`collections`, `cacheTtlSeconds`,
`failureTtlSeconds`). See the [backend README](https://github.com/usebruno/bruno-backstage-plugin/blob/main/plugins/bruno-backend/README.md), which also covers the
[permissions](https://github.com/usebruno/bruno-backstage-plugin/blob/main/plugins/bruno-backend/README.md#permissions).

## Exports

| Entry point                              | Exports                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@usebruno/backstage-plugin-bruno`       | `brunoPlugin`, `BrunoDashboardPage`, `AddBrunoEntityPage`, `EntityBrunoCollectionsCard`, `EntityBrunoCollectionInfoCard`, `EntityBrunoRelatedApisCard`, `EntityBrunoCollectionContent`, `EntityBrunoApiCollectionsContent`, `EntityBrunoEditCollectionDialog`, `EntityBrunoDeleteCollectionDialog`, `EntityBrunoCollectionDialogProps` (type), `isBrunoEntity`, `isUiBrunoEntity`, `useUiCollectionPermissions`, `BrunoKindIcon`, `BrunoIconColor`, `brunoApiRef`, `BrunoApi` (type), `BrunoClient` |
| `@usebruno/backstage-plugin-bruno/alpha` | default (new frontend system plugin), `brunoAppModule`, `brunoCatalogModule`, `brunoTranslationRef`                                                                                                                                                                                                                                                                                                                                                                                                 |

## Development

Run `yarn start` in this directory to serve the plugin on its own through
`dev/index.tsx`. This uses the new frontend system and still needs the backend
running. To run the whole demo, run `yarn start` from the root of the
[bruno-backstage-plugin](https://github.com/usebruno/bruno-backstage-plugin) repository for the new frontend
system, or `yarn start:legacy` for the legacy app.
