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
import { catalogModuleBruno } from '@usebruno/backstage-plugin-backend';

backend.add(import('@usebruno/backstage-plugin-backend'));
backend.add(catalogModuleBruno);
```

That resolves through Yarn workspaces (`"workspace:^"`), so the backend always runs the local plugin
source rather than a published version. It is served under `/api/bruno`.

## Configuration

| Concern     | Local (`app-config.yaml`)    | Production (`app-config.production.yaml`)      | Staging (`app-config.staging.yaml`)     |
| ----------- | ---------------------------- | ---------------------------------------------- | --------------------------------------- |
| Database    | `better-sqlite3`, `:memory:` | PostgreSQL via `POSTGRES_*` env vars           | Inherited                               |
| Auth        | Guest provider               | Guest provider, `auth.environment: production` | Guest and GitHub providers              |
| Permissions | Disabled                     | Inherited                                      | Demo policy (`src/permissionPolicy.ts`) |
| Base URL    | `http://localhost:7007`      | `http://localhost:7007`                        | Inherited                               |

The staging file is loaded on top of the other two: `yarn start:staging` from the repository root
locally, or `docker-compose.staging.yaml` in Docker. See the
[root README](../../README.md#instances) for the two instances.

Staging uses the standard GitHub provider module with the built-in
`emailLocalPartMatchingUserEntityName` sign-in resolver, set under both environments in
`app-config.staging.yaml`. Only GitHub accounts whose public email is a `usebruno.com` address can
sign in, as `user:default/<email local part>`. `dangerouslyAllowSignInWithoutUserInCatalog` lets them
in without a User entity in the catalog. Staging also keeps the guest provider.

The demo policy allows everything except the Bruno permissions. It grants those by user or group
membership: `user:default/guest`, `group:default/guests` and `group:default/bruno-admins` get all of
them, `group:default/bruno-editors` only `bruno.collection.update`, and `group:default/bruno-viewers`
none. A signed-in user who is in none of these, such as a GitHub user on staging, gets all of them.
The `bruno-*` groups and their users exist only in the end-to-end catalog
(`e2e-tests/catalog/org.yaml`), and the end-to-end config turns permissions on.

Because the development database is **in-memory**, the catalog is rebuilt from scratch on every
restart. Nothing persists between runs.

Requests are authenticated. To call the API locally, mint a guest token:

```sh
TOKEN=$(curl -s -X POST http://localhost:7007/api/auth/guest/refresh | jq -r .backstageIdentity.token)
curl -s "http://localhost:7007/api/catalog/entities?limit=5" -H "Authorization: Bearer $TOKEN"
```

## The catalog

Entity locations are configured under `catalog.locations` in the root `app-config.yaml`. The demo
catalog and its Bruno collections come from the
[bruno-backstage-plugin-demo-data](https://github.com/usebruno/bruno-backstage-plugin-demo-data)
repository on GitHub. See the [root README](../../README.md#the-demo-catalog) for how they are
loaded and for how to force a catalog refresh without restarting.

To add an entity, add it to the demo data repository and list it in one of its Location files. Its
kind must be allowed by the global `catalog.rules`. Catalog processing errors are logged by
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
