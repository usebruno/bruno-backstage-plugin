# Bruno Plugin for Backstage

Bring your [Bruno](https://www.usebruno.com) collections into [Backstage](https://backstage.io) and link them to the APIs they test.

[Live demo](https://backstage.usebruno.com) | [Documentation](https://docs.usebruno.com/integrations/backstage/overview) | [GitHub](https://github.com/usebruno/bruno-backstage-plugin)

![Bruno dashboard in Backstage](https://raw.githubusercontent.com/usebruno/bruno-backstage-plugin/main/assets/dashboard.png)

## Features

- **Link collections to your APIs.** Each API page lists its Bruno collections.
- **Preview a collection.** Browse its requests, parameters and code snippets in Backstage.
- **Find every collection in one place.** Search by name, or filter by owner and tag.
- **Add a collection from Backstage.** The plugin opens a pull request on GitHub for you.
- **Open in Bruno.** Go from Backstage to the Bruno app with one click.

## Table of Contents

- [Requirements](#requirements)
- [Setup](#setup)
  - [1. Install the packages](#1-install-the-packages)
  - [2. Set up the backend](#2-set-up-the-backend)
  - [3. Set up the frontend](#3-set-up-the-frontend)
  - [4. Update app-config.yaml](#4-update-app-configyaml)
  - [5. Check that it works](#5-check-that-it-works)
- [Legacy frontend system](#legacy-frontend-system)
- [Add a collection](#add-a-collection)
- [Pull requests from Backstage](#pull-requests-from-backstage)
- [Configuration](#configuration)
- [Permissions](#permissions)
- [Customize the plugin](#customize-the-plugin)
- [Peer dependencies](#peer-dependencies)

## Requirements

- Backstage 1.51 or later (tested up to 1.57)
- The new backend system
- The new or legacy frontend system
- Collections stored on GitHub, GitHub Enterprise, GitLab or Bitbucket Cloud

## Setup

### 1. Install the packages

The plugin has a frontend and a backend package, and you need both. From your Backstage root:

```sh
yarn --cwd packages/app add @usebruno/backstage-plugin
yarn --cwd packages/backend add @usebruno/backstage-plugin-backend
```

If Yarn warns about missing packages, see [Peer dependencies](#peer-dependencies).

### 2. Set up the backend

```ts
// packages/backend/src/index.ts
import { catalogModuleBruno } from '@usebruno/backstage-plugin-backend';

backend.add(import('@usebruno/backstage-plugin-backend'));
backend.add(catalogModuleBruno);
```

### 3. Set up the frontend

Import the Backstage UI stylesheet if your app doesn't already:

```ts
// packages/app/src/index.tsx
import '@backstage/ui/css/styles.css';
```

Then add the plugin to your app. If your app uses the legacy frontend system, follow [these steps](#legacy-frontend-system) instead and come back for step 4.

```tsx
// packages/app/src/App.tsx
import { createApp } from '@backstage/frontend-defaults';
import brunoPlugin, {
  brunoAppModule,
  brunoCatalogModule,
} from '@usebruno/backstage-plugin/alpha';

export default createApp({
  features: [
    // ...your existing features
    brunoPlugin,
    brunoAppModule,
    brunoCatalogModule,
  ],
});
```

- If your app sets `app.packages: all`, Backstage finds `brunoPlugin` by itself and you can leave it out. Keep the two modules, which add the Bruno icon.
- If your app already overrides the catalog's entity presentation API, leave out `brunoCatalogModule` and pass `kindIcons: { bruno: BrunoKindIcon }` to your own override.

### 4. Update app-config.yaml

Add `Bruno` to the kinds your catalog allows, and give Backstage access to the repositories that hold your collections:

```yaml
# app-config.yaml
catalog:
  rules:
    - allow: [Component, System, API, Resource, Location, Bruno]

integrations:
  github:
    - host: github.com
      token: ${GITHUB_TOKEN}
```

If you already have these sections, add to them instead of replacing them.

- Public GitHub repositories work without a token, but GitHub limits you to 60 requests an hour.
- A GitHub fine-grained token needs read access to **Contents** and **Metadata**.
- GitLab and Bitbucket Cloud need their own entry. See the Backstage guides for [GitLab](https://backstage.io/docs/integrations/gitlab/locations) and [Bitbucket Cloud](https://backstage.io/docs/integrations/bitbucketCloud/locations).

### 5. Check that it works

Restart Backstage and open `/bruno`. You should see an empty Bruno dashboard. Next, [add a collection](#add-a-collection).

## Legacy frontend system

Your app needs:

- `@backstage/app-defaults` 1.7.9 or later, with `<AlertDisplay />` in the app
- The catalog import page (`CatalogImportPage`)
- `scmIntegrationsApiRef` in `apis.ts`, as in the default Backstage app

Our [example legacy app](https://github.com/usebruno/bruno-backstage-plugin/tree/main/packages/app-legacy/src) has all of these steps in place.

**1. Add the pages and the Bruno icon**

```tsx
// packages/app/src/App.tsx
import { catalogPlugin } from '@backstage/plugin-catalog';
import {
  AddBrunoEntityPage,
  BrunoDashboardPage,
  BrunoKindIcon,
  brunoPlugin,
} from '@usebruno/backstage-plugin';

const app = createApp({
  // ...your existing options
  icons: { 'kind:bruno': BrunoKindIcon },
  bindRoutes({ bind }) {
    // ...your existing bindings
    bind(brunoPlugin.externalRoutes, {
      catalogIndex: catalogPlugin.routes.catalogIndex,
    });
  },
});

// Inside <FlatRoutes>
<Route path="/bruno" element={<BrunoDashboardPage />} />
<Route path="/bruno/add" element={<AddBrunoEntityPage />} />
```

**2. Show the Bruno icon in the catalog**

```ts
// packages/app/src/apis.ts
import { AnyApiFactory, createApiFactory } from '@backstage/core-plugin-api';
import { DefaultEntityPresentationApi } from '@backstage/plugin-catalog';
import {
  catalogApiRef,
  entityPresentationApiRef,
} from '@backstage/plugin-catalog-react';
import { BrunoKindIcon } from '@usebruno/backstage-plugin';

export const apis: AnyApiFactory[] = [
  // ...your existing APIs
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

**3. Add Bruno to the sidebar**

```tsx
// packages/app/src/components/Root/Root.tsx
import { BrunoKindIcon } from '@usebruno/backstage-plugin';

<SidebarItem icon={BrunoKindIcon} to="bruno" text="Bruno" />;
```

**4. Add Bruno to your entity pages**

```tsx
// packages/app/src/components/catalog/EntityPage.tsx
import {
  EntityBrunoApiCollectionsContent,
  EntityBrunoCollectionContent,
  EntityBrunoCollectionInfoCard,
  EntityBrunoCollectionsCard,
  EntityBrunoRelatedApisCard,
  isBrunoEntity,
} from '@usebruno/backstage-plugin';

// Add the card and the tab to your existing API page
const apiPage = (
  <EntityLayout>
    <EntityLayout.Route path="/" title="Overview">
      <Grid container spacing={3}>
        {/* ...your existing cards */}
        <Grid item md={6} xs={12}>
          <EntityBrunoCollectionsCard />
        </Grid>
      </Grid>
    </EntityLayout.Route>
    {/* ...your existing tabs */}
    <EntityLayout.Route path="/collection" title="Collection">
      <EntityBrunoApiCollectionsContent />
    </EntityLayout.Route>
  </EntityLayout>
);

// Add a page for Bruno collections
const brunoPage = (
  <EntityLayout>
    <EntityLayout.Route path="/" title="Overview">
      <Grid container spacing={3}>
        <Grid item md={8} xs={12}>
          <EntityBrunoCollectionInfoCard />
        </Grid>
        <Grid item md={4} xs={12}>
          <EntityAboutCard />
        </Grid>
        <Grid item md={8} xs={12}>
          <EntityBrunoRelatedApisCard />
        </Grid>
      </Grid>
    </EntityLayout.Route>
    <EntityLayout.Route path="/collection" title="Collection">
      <EntityBrunoCollectionContent />
    </EntityLayout.Route>
  </EntityLayout>
);

export const entityPage = (
  <EntitySwitch>
    {/* ...your existing cases */}
    <EntitySwitch.Case if={isBrunoEntity} children={brunoPage} />
  </EntitySwitch>
);
```

Keep the path of both tabs as `/collection`, because the plugin links to it.

**5. Optional: add Edit and Delete to the menu**

You only need this if you set `bruno.allowRuntimeWrites` to `true`. Copy `BrunoEntityLayout` from the [example `EntityPage.tsx`](https://github.com/usebruno/bruno-backstage-plugin/blob/main/packages/app-legacy/src/components/catalog/EntityPage.tsx) and use it in place of `EntityLayout` in `brunoPage`.

Now go back to [step 4 of the setup](#4-update-app-configyaml).

## Add a collection

There are three ways to add a collection.

**With a `catalog-info.yaml` file (recommended).** Put it next to your collection, then register it in Backstage like any other catalog file:

```yaml
apiVersion: usebruno.com/v1alpha1
kind: Bruno
metadata:
  name: payments-collection
  title: Payments API
spec:
  type: collection
  owner: group:default/team-payments
  partOf:
    - api:default/payments-api
```

| Field            | Required | Description                                                                                             |
| ---------------- | -------- | ------------------------------------------------------------------------------------------------------- |
| `spec.type`      | Yes      | Always `collection`                                                                                     |
| `spec.owner`     | No       | The team or user that owns the collection                                                               |
| `spec.partOf`    | No       | The APIs this collection covers                                                                         |
| `spec.url`       | No       | URL of the collection folder. Set it if the collection is not in the same folder as `catalog-info.yaml` |
| `metadata.title` | No       | Taken from the collection if you leave it out                                                           |

**From `app-config.yaml`.** Useful when a platform team manages the list:

```yaml
bruno:
  collections:
    - type: url
      name: payments
      url: https://github.com/acme/apis/tree/main/collections/payments
      owner: group:default/team-payments
      partOf: [api:default/payments-api]
```

**From Backstage.** Open `/bruno/add`, paste the URL of the collection folder and follow the steps. To let it open pull requests, finish the next section.

## Pull requests from Backstage

The form at `/bruno/add` opens pull requests on GitHub and GitHub Enterprise, using the signed-in user's own GitHub account. On GitLab and Bitbucket Cloud, users download the `catalog-info.yaml` and add it themselves.

To turn pull requests on:

1. Create a [GitHub OAuth app](https://backstage.io/docs/auth/github/provider) with the callback URL `<backend URL>/api/auth/github/handler/frame`.
2. Install the GitHub auth module:

   ```sh
   yarn --cwd packages/backend add @backstage/plugin-auth-backend-module-github-provider
   ```

   ```ts
   // packages/backend/src/index.ts
   backend.add(import('@backstage/plugin-auth-backend-module-github-provider'));
   ```

3. Add the app's ID and secret:

   ```yaml
   # app-config.yaml
   auth:
     providers:
       github:
         development:
           clientId: ${AUTH_GITHUB_CLIENT_ID}
           clientSecret: ${AUTH_GITHUB_CLIENT_SECRET}
   ```

   `development` must match your `auth.environment`, so use `production` in production.

Users don't have to sign in to Backstage with GitHub. They are asked to authorize it when they open a pull request.

## Configuration

All settings are optional.

```yaml
# app-config.yaml
bruno:
  allowRuntimeWrites: false
  cacheTtlSeconds: 1800
  failureTtlSeconds: 60
  collections: []
```

| Key                             | Default             | Description                                                                                                          |
| ------------------------------- | ------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `bruno.allowRuntimeWrites`      | `false`             | Lets users add, edit and delete collections directly in Backstage. When `false`, they can only open a pull request   |
| `bruno.collections`             | `[]`                | Collections to add to the catalog. `type`, `name` and `url` are required. `title`, `owner` and `partOf` are optional |
| `bruno.cacheTtlSeconds`         | `1800`              | How long a collection is cached before the plugin checks Git again                                                   |
| `bruno.failureTtlSeconds`       | `60`                | How long a failed read is cached before the plugin tries again                                                       |
| `catalog.import.entityFilename` | `catalog-info.yaml` | Name of the file added by the pull request                                                                           |

## Permissions

These permissions apply when `bruno.allowRuntimeWrites` is `true`. When it is `false`, all three actions are refused.

| Permission                | Controls                                 |
| ------------------------- | ---------------------------------------- |
| `bruno.collection.create` | Adding a collection in Backstage         |
| `bruno.collection.update` | Editing a collection added in Backstage  |
| `bruno.collection.delete` | Deleting a collection added in Backstage |

**Important:** turn on the Backstage [permission framework](https://backstage.io/docs/permissions/overview) before you set `allowRuntimeWrites` to `true`. Without it, every signed-in user can add, edit and delete these collections.

The [backend plugin README](https://github.com/usebruno/bruno-backstage-plugin/blob/main/plugins/bruno-backend/README.md#permissions) shows how to use them in a policy.

## Customize the plugin

This section is for the new frontend system. Every page, card and tab is an extension you can turn off:

```yaml
# app-config.yaml
app:
  extensions:
    - entity-card:bruno/collections: false
```

| Extension                                             | What it adds                                           |
| ----------------------------------------------------- | ------------------------------------------------------ |
| `page:bruno`                                          | Bruno dashboard at `/bruno`                            |
| `page:bruno/add`                                      | Add Bruno Collection page at `/bruno/add`              |
| `entity-card:bruno/collections`                       | Bruno Collections card on API pages                    |
| `entity-content:bruno/api-collection`                 | Collection tab on API pages                            |
| `entity-card:bruno/collection-info`                   | Bruno card on collection pages, with Open in Bruno     |
| `entity-card:bruno/related-apis`                      | Associated APIs card on collection pages               |
| `entity-content:bruno/collection`                     | Collection tab on collection pages                     |
| `entity-context-menu-item:bruno/edit-ui-collection`   | Edit in the menu, for collections added in Backstage   |
| `entity-context-menu-item:bruno/delete-ui-collection` | Delete in the menu, for collections added in Backstage |

Collections don't have TechDocs. To hide the empty TechDocs tab and link on their pages:

```yaml
# app-config.yaml
app:
  extensions:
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

## Peer dependencies

The plugin uses the Backstage packages your app already has, so your app needs these installed:

- `@backstage/core-components`
- `@backstage/core-plugin-api`
- `@backstage/frontend-plugin-api`
- `@backstage/integration-react`
- `@backstage/plugin-app-react` (optional)
- `@backstage/plugin-auth-react`
- `@backstage/plugin-catalog`
- `@backstage/plugin-catalog-import`
- `@backstage/plugin-catalog-react`
- `@backstage/plugin-permission-react`
- `@backstage/ui`
- `react`
- `react-router-dom`

Most apps already have nearly all of them. If Yarn warns that one is missing, add it at the version that matches your Backstage release. You can find that version at `https://versions.backstage.io/v1/releases/<version>/manifest.json`.

## Support

- [Report a bug or request a feature](https://github.com/usebruno/bruno-backstage-plugin/issues)
- [Ask a question on Bruno's GitHub Discussions](https://github.com/usebruno/bruno/discussions)
- [Contribute to the plugin](https://github.com/usebruno/bruno-backstage-plugin/blob/main/CONTRIBUTING.md)

## License

[MIT](https://github.com/usebruno/bruno-backstage-plugin/blob/main/plugins/bruno/LICENSE)
