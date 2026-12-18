<p align="center">
  <img src="assets/bruno-logo.png" width="100" alt="Bruno logo" />
</p>

<h1 align="center">Bruno Plugin for Backstage</h1>

<p align="center">
  <a href="https://www.npmjs.com/package/@usebruno/backstage-plugin"><img src="https://img.shields.io/npm/v/@usebruno/backstage-plugin?label=frontend" alt="Frontend plugin on npm" /></a>
  <a href="https://www.npmjs.com/package/@usebruno/backstage-plugin-backend"><img src="https://img.shields.io/npm/v/@usebruno/backstage-plugin-backend?label=backend" alt="Backend plugin on npm" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT license" /></a>
</p>

<p align="center">
  <a href="https://backstage.usebruno.com"><b>Live demo</b></a> |
  <a href="https://docs.usebruno.com/integrations/backstage/overview"><b>Documentation</b></a> |
  <a href="https://www.usebruno.com"><b>Website</b></a>
</p>

The official [Bruno](https://www.usebruno.com) plugin for [Backstage](https://backstage.io). It brings your Bruno collections into your developer portal and links them to the APIs they test, so your team can find a collection, see who owns it, and open it in Bruno with one click.

![Bruno dashboard in Backstage](assets/dashboard.png)

## Table of Contents

- [Features](#features)
- [Quick start](#quick-start)
- [Add your first collection](#add-your-first-collection)
- [Compatibility](#compatibility)
- [Documentation](#documentation)
- [Contributing](#contributing)
- [Support](#support)
- [License](#license)

## Features

### Link collections to your APIs

Open an API in Backstage and its Bruno collections are right there. A collection can cover one API or many, and it shows up in the relations graph too.

[See it on the Spotify Catalog API](https://backstage.usebruno.com/catalog/default/api/spotify-catalog)

![Bruno Collections card on an API page](assets/api-page.png)

### Preview a collection

Browse the requests, parameters, auth and code snippets in a collection without leaving Backstage.

[Preview the Spotify Music Discovery collection](https://backstage.usebruno.com/catalog/default/bruno/spotify-music-discovery-collection/collection)

![Collection tab showing a request](assets/collection-tab.png)

### Find every collection in one place

The Bruno dashboard lists all your collections. Search by name, or filter by owner and tag.

[Open the dashboard](https://backstage.usebruno.com/bruno)

![Searching collections in the Bruno dashboard](assets/search-collections.png)

### Add a collection from Backstage

Paste the URL of a collection folder, pick an owner and the APIs it covers, and the plugin opens a pull request on GitHub for you.

[Try the form](https://backstage.usebruno.com/bruno/add)

![Add Bruno Collection form](assets/add-collection.png)

### Open in Bruno

Open any collection in the Bruno app with one click and start sending requests.

[See it on the Spotify Music Discovery collection](https://backstage.usebruno.com/catalog/default/bruno/spotify-music-discovery-collection)

![Bruno card with the Open in Bruno button on a collection page](assets/open-in-bruno.png)

## Quick start

These steps are for a Backstage app on the new frontend system. On the legacy frontend system, follow the [frontend plugin README](plugins/bruno/README.md#legacy-frontend-system) instead of step 3.

**1. Install both packages** from your Backstage root:

```sh
yarn --cwd packages/app add @usebruno/backstage-plugin
yarn --cwd packages/backend add @usebruno/backstage-plugin-backend
```

If Yarn warns about missing peer dependencies, see the [frontend plugin README](plugins/bruno/README.md#peer-dependencies).

**2. Add the backend plugin:**

```ts
// packages/backend/src/index.ts
import { catalogModuleBruno } from '@usebruno/backstage-plugin-backend';

backend.add(import('@usebruno/backstage-plugin-backend'));
backend.add(catalogModuleBruno);
```

**3. Add the frontend plugin:**

```tsx
// packages/app/src/App.tsx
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

```ts
// packages/app/src/index.tsx
import '@backstage/ui/css/styles.css';
```

**4. Allow Bruno collections in the catalog.** Add `Bruno` to your existing list of kinds:

```yaml
# app-config.yaml
catalog:
  rules:
    - allow: [Component, System, API, Resource, Location, Bruno]
```

Restart Backstage and open `/bruno`.

## Add your first collection

Put a `catalog-info.yaml` next to your collection:

```yaml
apiVersion: usebruno.com/v1alpha1
kind: Bruno
metadata:
  name: payments-collection
spec:
  type: collection
  owner: team-payments
  partOf:
    - payments-api
```

Then register the file in Backstage like any other catalog file. You can also use the form at `/bruno/add`, or [list collections in `app-config.yaml`](plugins/bruno-backend/README.md#configuration).

The plugin reads collections with the Git access already set up in your Backstage. Private repositories need a token under [`integrations`](plugins/bruno-backend/README.md#git-access).

## Compatibility

|                  | Supported                                                                                       |
| ---------------- | ----------------------------------------------------------------------------------------------- |
| Backstage        | 1.51 or later (tested up to 1.57)                                                               |
| Frontend system  | New and legacy                                                                                  |
| Backend system   | New                                                                                             |
| Read collections | GitHub, GitHub Enterprise, GitLab, Bitbucket Cloud                                              |
| Pull requests    | GitHub, GitHub Enterprise. On other hosts, download the `catalog-info.yaml` and add it yourself |

## Documentation

- [Bruno docs for Backstage](https://docs.usebruno.com/integrations/backstage/overview)
- [Frontend plugin](plugins/bruno/README.md): `@usebruno/backstage-plugin`
- [Backend plugin](plugins/bruno-backend/README.md): `@usebruno/backstage-plugin-backend`

## Contributing

Issues and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) to run the demo and work on the plugins.

## Support

- [Report a bug or request a feature](https://github.com/usebruno/bruno-backstage-plugin/issues)
- [Ask a question on Bruno's GitHub Discussions](https://github.com/usebruno/bruno/discussions)
- [Join us on Discord](https://discord.com/invite/KgcZUncpjq)

## License

[MIT](LICENSE)
