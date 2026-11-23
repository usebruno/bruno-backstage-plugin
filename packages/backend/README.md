# Bruno Backstage Backend

The backend of the Bruno Backstage demo instance.

This package is **private and never published**. It exists to host the Bruno backend plugin and
serve the demo catalog. The published plugin lives in
[`plugins/bruno-backend`](../../plugins/bruno-backend/README.md).

## Requirements

Inherited from the repository root — Node.js 22 or 24, Yarn 4.13.0, Backstage 1.54.0. See the
[root README](../../README.md#requirements). Beyond that:

| Requirement    | When needed                                                                             |
| -------------- | --------------------------------------------------------------------------------------- |
| Docker         | TechDocs generation (`techdocs.generator.runIn: docker`), and `yarn build-image`.       |
| PostgreSQL     | Production config only. Local development uses in-memory SQLite.                        |
| `GITHUB_TOKEN` | The GitHub integration — scaffolder publishing, reading catalog files from GitHub URLs. |

None of these are required for a first local run.

## Running

From the repository root, which starts the backend and frontend together:

```sh
yarn start
```

To run only the backend, from this directory:

```sh
yarn start
```

The backend listens on **port 7007**. Local configuration overrides, including secrets, belong in
`app-config.local.yaml` at the repository root — it is gitignored.

## What is wired in

Plugins are registered explicitly in `src/index.ts` using the
[new backend system](https://backstage.io/docs/backend-system/index). Alongside the standard set —
catalog, scaffolder, techdocs, auth, permissions, search, kubernetes, notifications, signals, and
MCP actions — the demo adds the Bruno plugin and its catalog module:

```ts
import { catalogModuleBruno } from '@usebruno/backstage-plugin-bruno-backend';

backend.add(import('@usebruno/backstage-plugin-bruno-backend'));
backend.add(catalogModuleBruno);
```

That resolves through Yarn workspaces (`"workspace:^"`), so the backend always runs the local plugin
source rather than a published version. It is served under `/api/bruno`.

## Configuration

| Concern     | Local (`app-config.yaml`)               | Production (`app-config.production.yaml`) |
| ----------- | --------------------------------------- | ----------------------------------------- |
| Database    | `better-sqlite3`, `:memory:`            | PostgreSQL via `POSTGRES_*` env vars      |
| Auth        | Guest provider                          | Guest provider                            |
| Permissions | Demo policy (`src/permissionPolicy.ts`) | Same                                      |
| Base URL    | `http://localhost:7007`                 | `http://localhost:7007`                   |

The demo policy allows everything except the Bruno permissions, which it grants by user or group membership:
`user:default/guest` and `group:default/bruno-admins` get all of them, `group:default/bruno-editors`
only `bruno.collection.update`, and `group:default/bruno-viewers` none. These groups and their users exist only in the end-to-end catalog
(`e2e-tests/catalog/org.yaml`); the demo catalog has `guest` alone.

Because the development database is **in-memory**, the catalog is rebuilt from scratch on every
restart. Nothing persists between runs.

Requests are authenticated. To call the API locally, mint a guest token:

```sh
TOKEN=$(curl -s -X POST http://localhost:7007/api/auth/guest/refresh | jq -r .backstageIdentity.token)
curl -s "http://localhost:7007/api/catalog/entities?limit=5" -H "Authorization: Bearer $TOKEN"
```

## The catalog

Entity locations are configured under `catalog.locations` in the root `app-config.yaml`. **File
targets are resolved relative to this package's directory**, which is why they are written as
`../../examples/...` — a path that looks wrong from the repository root but is correct here.

The demo serves five API entities, six Bruno collection entities, five components, a system, an
organizational file, and a scaffolder template. See the
[root README](../../README.md#the-demo-catalog) for the full list and for how to force a catalog
refresh without restarting.

To add an entity, drop the file under `examples/common/` and register it in `catalog.locations`
with appropriate `rules`. Catalog processing errors are logged by
`@backstage/plugin-catalog-backend-module-logs`, so check the backend output when an entity does not
appear.

## Building

```sh
yarn build         # compile this package
yarn build-image   # build the Docker image (uses ./Dockerfile)
```

The Docker build runs from the repository root context and produces an image tagged `backstage`.

## Testing

```sh
yarn test     # unit tests for this package
yarn lint     # lint this package
```

## Troubleshooting

**`EADDRINUSE: address already in use :::7007`** — a backend is already running. Find it with
`lsof -i :7007`.

**An entity is missing** — most often schema validation. `API` entities require `spec.definition`
in addition to `type`, `lifecycle`, and `owner`. Check the backend logs for the processing error.

**A catalog edit is not reflected** — the entity was processed before the edit landed. Force a
refresh (see the [root README](../../README.md#the-demo-catalog)) or restart.
