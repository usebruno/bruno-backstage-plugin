# bruno-backstage-plugin

A [Backstage](https://backstage.io) demo instance, owned by [Bruno](https://www.usebruno.com),
for showcasing Bruno's Backstage plugins.

The repository serves two distinct purposes, and the top-level directories split along that line:

| Directory   | Published? | Purpose                                                                |
| ----------- | ---------- | ---------------------------------------------------------------------- |
| `packages/` | No         | The demo Backstage instance. Private, exists only to run the showcase. |
| `plugins/`  | Yes        | The Bruno plugins, published to npm under the `@usebruno/` scope.      |

If you are here to **use a Bruno plugin in your own Backstage app**, you do not need this
repository — install the package from npm and follow its README:

- [`@usebruno/backstage-plugin-bruno`](./plugins/bruno/README.md) — frontend plugin
- [`@usebruno/backstage-plugin-bruno-backend`](./plugins/bruno-backend/README.md) — backend plugin

If you are here to **develop the plugins or run the demo**, read on.

## Requirements

| Requirement | Version  | Notes                                                                |
| ----------- | -------- | -------------------------------------------------------------------- |
| Node.js     | 22 or 24 | Enforced by `engines` in the root `package.json`.                    |
| Yarn        | 4.13.0   | Pinned via `packageManager`. Enable with `corepack enable`.          |
| Backstage   | 1.54.0   | Tracked in `backstage.json`; managed by `yarn backstage-cli`.        |
| Docker      | Optional | Only needed for TechDocs, which is configured to generate in Docker. |
| PostgreSQL  | Optional | Only for production config. Local dev uses in-memory SQLite.         |

A GitHub token is optional for a first run. It is only needed for the GitHub integration
(scaffolder publishing, reading catalog files from GitHub URLs).

## Quick start

```sh
corepack enable          # once per machine, to get the pinned Yarn
yarn install
yarn start
```

`yarn start` runs the frontend and backend together:

- Frontend — http://localhost:3000
- Backend — http://localhost:7007

The app is configured with the guest auth provider, so no login setup is required. The catalog is
mounted at `/` rather than `/catalog` (see `app.extensions` in `app-config.yaml`).

## Repository layout

```
packages/
  app/              Demo frontend  (private, not published)
  app-legacy/       Demo frontend on the legacy frontend system (private, not published)
  backend/          Demo backend   (private, not published)
plugins/
  bruno/            @usebruno/backstage-plugin-bruno           (frontend, published)
  bruno-backend/    @usebruno/backstage-plugin-bruno-backend   (backend, published)
examples/
  common/           Catalog entities served by the demo
e2e-tests/          Playwright tests for the whole app
app-config.yaml     Main config for local development
app-config.legacy.yaml  Port override for the legacy frontend
```

Each package has its own README covering its specifics:
[app](./packages/app/README.md) · [app-legacy](./packages/app-legacy/README.md) ·
[backend](./packages/backend/README.md) · [bruno](./plugins/bruno/README.md) ·
[bruno-backend](./plugins/bruno-backend/README.md)

## How the plugins reach the demo

The two plugins arrive by different routes, because only the frontend has automatic discovery.

**Frontend — auto-discovered at build time.** Nothing imports the plugin. The Backstage CLI bundler
reads `dependencies` in `packages/app/package.json`, keeps each package whose `backstage.role` is
`frontend-plugin` or `frontend-plugin-module`, and generates
`packages/app/node_modules/__backstage-autodetected-plugins__.js`, which assigns the resolved default
exports to `window['__@backstage/discovered__']`. `createApp` then prepends those to whatever is
listed in `features`. The whole step is gated on `app.packages` being set in `app-config.yaml` —
this demo uses `all`:

```yaml
app:
  packages: all
```

`@usebruno/backstage-plugin-bruno` declares `"role": "frontend-plugin"`, so it qualifies and lands in
that generated file alongside the 17 `@backstage/*` frontend plugins. Adding a frontend plugin to
`packages/app/package.json` is therefore the entire installation step.

When a package's `exports` contain `./alpha`, the bundler takes the default export of both `.` and
`./alpha`. Bruno's `FrontendPlugin` is the default export of `@usebruno/backstage-plugin-bruno/alpha`;
the package root has no default export, so discovery only loads the `/alpha` plugin. The root
carries the legacy frontend plugin (`brunoPlugin` with its page and entity components) and the
shared pieces (`isBrunoEntity`, `isUiBrunoEntity`, `BrunoKindIcon`, `brunoApiRef`, `BrunoClient`,
`brunoTranslationRef`).

The `features` array in `src/App.tsx` is only needed for features the bundler cannot discover —
modules that are not a package's default export. Here those are `navModule`, `homeModule` and `signInModule`
from `packages/app/src/modules/`, plus `brunoAppModule` and `brunoCatalogModule` from
`@usebruno/backstage-plugin-bruno/alpha`.

**Backend — always explicit.** The backend system has no equivalent discovery, so every plugin is
listed by hand in `packages/backend/src/index.ts`. Bruno needs the plugin and its catalog module,
which registers the `Bruno` kind processor and the collection entity provider:

```ts
import { catalogModuleBruno } from '@usebruno/backstage-plugin-bruno-backend';

backend.add(import('@usebruno/backstage-plugin-bruno-backend'));
backend.add(catalogModuleBruno);
```

Both plugins resolve through Yarn workspaces (`"workspace:^"`), so the demo always runs the local
source, never a published version.

## The demo catalog

`app-config.yaml` registers entity files from `examples/common/`. File targets are resolved relative
to the backend process, which is why they are written as `../../examples/...`.

| Entity                                                                                                       | Kind         |
| ------------------------------------------------------------------------------------------------------------ | ------------ |
| `github-rest-api`, `scim-provisioning-api`, `sarvam-ai`, `aws-secret-manager`, `google-cloud-secret-manager` | API          |
| `demo-system`                                                                                                | System       |
| `example-nodejs-template`                                                                                    | Template     |
| `guest` / `guests`                                                                                           | User / Group |

Each API entity carries an inline OpenAPI definition in `spec.definition`, rendered by the API Docs
plugin. The definitions are generated from the public Bruno collections at
[github.com/bruno-collections](https://github.com/bruno-collections).

Catalog edits are picked up on the processing interval rather than instantly. To apply one
immediately, force a refresh:

```sh
TOKEN=$(curl -s -X POST http://localhost:7007/api/auth/guest/refresh | jq -r .backstageIdentity.token)
curl -s "http://localhost:7007/api/catalog/entities?filter=kind=location" -H "Authorization: Bearer $TOKEN" \
  | jq -r '.[] | select(.spec.target | test("api-entities")) | "location:default/\(.metadata.name)"' \
  | xargs -I{} curl -s -X POST http://localhost:7007/api/catalog/refresh \
      -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -d '{"entityRef":"{}"}'
```

## Common tasks

| Command                 | Purpose                                                 |
| ----------------------- | ------------------------------------------------------- |
| `yarn start`            | Run frontend and backend together                       |
| `yarn start:legacy`     | Run the legacy frontend (port 3010) and backend         |
| `yarn start:legacy-app` | Run only the legacy frontend, against a running backend |
| `yarn test`             | Run tests for changed packages                          |
| `yarn test:all`         | Run all tests with coverage                             |
| `yarn test:e2e`         | Run Playwright end-to-end tests                         |
| `yarn lint:all`         | Lint every package                                      |
| `yarn tsc`              | Type-check the repository                               |
| `yarn fix`              | Apply Backstage CLI fixes and formatting                |
| `yarn build:all`        | Build every package                                     |
| `yarn build-image`      | Build the backend Docker image                          |
| `yarn new`              | Scaffold a new package via the Backstage CLI            |

To work on a single plugin in isolation with faster reloads, run `yarn start` inside that plugin's
directory. See the plugin READMEs for what that standalone harness does and does not include.

## End-to-end tests

`e2e-tests/` exercises the whole app — frontend, backend, catalog and both Bruno plugins — rather
than a single plugin, so the same specs can run against an app built on the legacy frontend system.
`generateProjects()` from `@backstage/e2e-test-utils` picks the folder up from the root package, and
every spec calls `failOnBrowserErrors()`.

```sh
GITHUB_TOKEN=$(gh auth token) yarn test:e2e
```

- The tests run against the production bundle served by the backend on `http://localhost:7007`.
  Outside CI, Playwright builds the app and starts the backend unless one is already running. The
  dev server on port 3000 is not used, because React development warnings fail
  `failOnBrowserErrors()`.
- Set `PLAYWRIGHT_URL` to point the specs at another frontend, and `PLAYWRIGHT_BACKEND_URL` when the
  backend used for setup and cleanup is not on port 7007.
- The specs read real public collections from
  [github.com/bruno-collections](https://github.com/bruno-collections). Without `GITHUB_TOKEN`, the
  anonymous GitHub rate limit of 60 requests per hour runs out within a couple of runs.
- Tests run on a single worker. Every write through the Bruno UI makes the entity provider replace
  its whole set of entities, and while that happens other entity pages briefly receive 404s from the
  catalog, which `failOnBrowserErrors()` reports as failures.
- Permissions are enabled with a demo policy in `packages/backend/src/permissionPolicy.ts`. The
  sample users in `examples/common/org.yaml` cover each role: `guest` and `alice` (`bruno-admins`)
  can do everything, `bob` (`bruno-editors`) can edit and link but not add or delete, and `carol`
  (`bruno-viewers`) can only view. People using the demo still sign in as `guest`. The e2e backend also loads
  `e2e-tests/app-config.e2e.yaml`, which enables the `oauth2Proxy` provider so a spec can run as
  another user with `test.use({ user: SAMPLE_USERS.editor })`.
- `e2e-tests/app-config.e2e.yaml` repeats the demo's `catalog.locations`, because config arrays
  replace each other instead of merging, and adds the QA descriptors in `e2e-tests/fixtures/catalog/`.
  Their collections live in
  [vasharma05-bruno/bruno-collections](https://github.com/vasharma05-bruno/bruno-collections).
- `runtime-writes.test.ts` switches `bruno.allowRuntimeWrites` off by rewriting
  `e2e-tests/app-config.runtime-writes.yaml`, which the backend reloads while it runs, and switches it
  back on afterwards. The file is gitignored; Playwright writes it before starting the backend, and
  the global setup sets it back to `true` and checks that the backend loaded the e2e configs.
- Rejected descriptors are checked through the catalog's unprocessed-entities endpoint, so each test
  waits for its own processing error.
- Collections created by the tests are named `e2e-*` and are deleted after each test. The demo
  database is in memory, so restarting the backend also clears them.

## Publishing

Only `plugins/*` are published, under the `@usebruno/` scope, as MIT-licensed packages. The
`packages/*` workspaces are marked private and are never released. Release steps are documented in
each plugin's README.
