# Bruno Backstage Backend Plugin

Backend for [`@usebruno/backstage-plugin-bruno`](../bruno/README.md). It serves the Bruno API under
`/api/bruno`, and its catalog module adds `Bruno` entities to the catalog.

The package provides two features:

- The default export, the `bruno` backend plugin: lists, adds, edits and deletes collections, and
  serves the collection view.
- `catalogModuleBruno`: a catalog module that registers the `Bruno` kind processor and an entity
  provider that emits one `Bruno` entity per collection, from config and from collections added in
  the UI.

The processor also adds an "Open in Bruno" entry to each `Bruno` entity's `metadata.links`, so the
catalog's Links card opens the collection in Bruno. The link uses the `bruno` icon key, so the app must
register a `bruno` icon (the frontend plugin does this through `brunoAppModule`, or legacy apps pass
`BrunoIconColor`); otherwise the Links card shows the default link icon.

When the collection has docs, the processor writes them to the `usebruno.com/docs` annotation, which
the frontend's **Bruno** card renders as Markdown. The annotation is removed when the collection has
no docs.

## Installation

This plugin is installed via the `@usebruno/backstage-plugin-bruno-backend` package. To install it to your backend package, run the following command:

```bash
# From your root directory
yarn --cwd packages/backend add @usebruno/backstage-plugin-bruno-backend
```

Then add the plugin and the catalog module to your backend in `packages/backend/src/index.ts`:

```ts
import { catalogModuleBruno } from '@usebruno/backstage-plugin-bruno-backend';

const backend = createBackend();
// ...
backend.add(import('@usebruno/backstage-plugin-bruno-backend'));
backend.add(catalogModuleBruno);
```

The catalog must accept the `Bruno` kind:

```yaml
# app-config.yaml
catalog:
  rules:
    - allow: [Component, System, API, Resource, Location, Bruno]
```

## Configuration

| Key                         | Default | Description                                                                                                                                                                                                                      |
| --------------------------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bruno.collections`         | `[]`    | Collections to add to the catalog. Each entry has `type: url`, `url`, `name`, and optional `title`, `owner` and `partOf`.                                                                                                        |
| `bruno.cacheTtlSeconds`     | `1800`  | How long a fetched collection is cached.                                                                                                                                                                                         |
| `bruno.failureTtlSeconds`   | `60`    | How long a failed fetch is cached before it is retried.                                                                                                                                                                          |
| `bruno.allowRuntimeWrites`  | `false` | Allows adding, editing and deleting collections from the UI. Also read by the frontend.                                                                                                                                          |
| `bruno.extraAllowedOrigins` | `[]`    | Extra frontend origins, besides `app.baseUrl`, allowed to embed the collection docs iframe (CSP `frame-ancestors`) and send it theme messages. Exact origins, no wildcards. Same idea as `auth.experimentalExtraAllowedOrigins`. |

```yaml
# app-config.yaml
bruno:
  allowRuntimeWrites: true
  extraAllowedOrigins: [https://legacy-backstage.example.com]
  collections:
    - type: url
      name: my-collection
      url: https://github.com/my-org/my-repo/tree/main/collections/my-collection
      owner: group:default/my-team
```

The routes are guarded by the permissions in
[`@usebruno/backstage-plugin-bruno-common`](../bruno-common/README.md).

## Development

This plugin backend can be started in a standalone mode from directly in this
package with `yarn start`. It is a limited setup that is most convenient when
developing the plugin backend itself.

If you want to run the entire project, including the frontend, run `yarn start` from the root directory.
