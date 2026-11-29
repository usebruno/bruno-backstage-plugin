# bruno-backstage-plugin

A [Backstage](https://backstage.io) demo instance, owned by [Bruno](https://www.usebruno.com),
for showcasing Bruno's Backstage plugins.

The repository serves two distinct purposes, and the top-level directories split along that line:

| Directory   | Published? | Purpose                                                                                                                 |
| ----------- | ---------- | ----------------------------------------------------------------------------------------------------------------------- |
| `packages/` | No         | The demo Backstage instance. Private, exists only to run the showcase.                                                  |
| `plugins/`  | Partly     | The frontend and backend plugins, published to npm under `@usebruno/`. `bruno-common` is private and bundled into both. |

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

A GitHub token is needed to show the demo collections while this repository is private (see
[Instances](#instances)). It is also used by the GitHub integration (scaffolder publishing, reading
catalog files from GitHub URLs).

## Quick start

```sh
corepack enable          # once per machine, to get the pinned Yarn
yarn install
yarn start
```

`yarn start` runs the frontend and backend together:

- Frontend — http://localhost:3000
- Backend — http://localhost:7007

This runs the public demo: visitors are signed in as `guest` automatically, so no login setup is
required. The catalog is mounted at `/` rather than `/catalog` (see `app.extensions` in
`app-config.yaml`).

## Instances

The same code runs as two instances, which differ only in config:

|                 | Public demo                               | Staging                                                                   |
| --------------- | ----------------------------------------- | ------------------------------------------------------------------------- |
| Config          | `app-config.yaml`                         | `app-config.yaml` + `app-config.staging.yaml`                             |
| Sign-in         | Automatic, as `guest`                     | Choice of guest or GitHub OAuth                                           |
| Permissions     | Disabled, every signed-in user can do all | Enabled, with the demo policy                                             |
| Run locally     | `yarn start`, `yarn start:legacy`         | `yarn start:staging`, `yarn start:legacy:staging`                         |
| Run with Docker | `docker compose up`                       | `docker compose -f docker-compose.yaml -f docker-compose.staging.yaml up` |

Staging needs a [GitHub OAuth app](https://backstage.io/docs/auth/github/provider) whose callback
URL is `<backend base URL>/api/auth/github/handler/frame`. Put its client ID and secret in `.env` as
`AUTH_GITHUB_CLIENT_ID` and `AUTH_GITHUB_CLIENT_SECRET` (see `.env.example`).

The staging sign-in page offers both guest and GitHub, and signs in automatically only with the
provider a visitor chose before. Any GitHub account can sign in to staging. There is no
organization or team restriction: every GitHub user signs in as `user:default/<username>`, is a
member of `group:default/guests`, and gets every Bruno permission from the demo policy. Guest signs
in as `user:default/guest`, which is also a member of `group:default/guests`, so guests get every
Bruno permission on staging too.

The demo Bruno entities read their collections from `examples/demo/collections/` in this repository
on GitHub. While the repository is private, both instances need `GITHUB_TOKEN` in `.env` with read
access to it, or the Collection tab fails. Once it is public the token is optional, but it still
avoids GitHub's rate limit for anonymous requests.

`app.signInProviders` (`guest`, `github`) picks the providers on the sign-in page of both frontends.
With `guest` alone, the page signs in as guest without asking. In Docker, `app-config.production.yaml`
is loaded too: it switches to PostgreSQL, allows the guest provider under `NODE_ENV=production` and
sets `auth.environment` to `production`. Build the backend on the host before either Docker command,
as described at the top of `packages/backend/Dockerfile`.

## Repository layout

```
packages/
  app/              Demo frontend  (private, not published)
  app-legacy/       Demo frontend on the legacy frontend system (private, not published)
  backend/          Demo backend   (private, not published)
plugins/
  bruno/            @usebruno/backstage-plugin-bruno           (frontend, published)
  bruno-backend/    @usebruno/backstage-plugin-bruno-backend   (backend, published)
  bruno-common/     @usebruno/backstage-plugin-bruno-common    (shared code, private, inlined into both plugins at build time)
examples/
  demo/             Catalog entities served by the demo, copied from demo.backstage.io
e2e-tests/          Playwright tests for the whole app
app-config.yaml     Main config for local development
app-config.legacy.yaml  Port override for the legacy frontend
app-config.staging.yaml Staging overrides: guest and GitHub sign-in, permissions
```

Each package has its own README covering its specifics:
[app](./packages/app/README.md) · [app-legacy](./packages/app-legacy/README.md) ·
[backend](./packages/backend/README.md) · [bruno](./plugins/bruno/README.md) ·
[bruno-backend](./plugins/bruno-backend/README.md) ·
[bruno-common](./plugins/bruno-common/README.md)

## How the plugins reach the demo

The two plugins arrive by different routes, because only the frontend has automatic discovery.

**Frontend — auto-discovered at build time.** The app never imports the `FrontendPlugin` itself;
`src/App.tsx` imports only the two Bruno modules it wires explicitly (see below). The Backstage CLI
bundler reads `dependencies` in `packages/app/package.json`, keeps each package whose
`backstage.role` is `frontend-plugin` or `frontend-plugin-module`, and generates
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

`app-config.yaml` registers entity files from `examples/demo/`, a local copy of the catalog behind
[demo.backstage.io](https://demo.backstage.io). File targets are resolved relative to the backend
process, which is why they are written as `../../examples/...`. See
[examples/demo/README.md](./examples/demo/README.md) for the sources, licences and local changes.

| Entity                                                                                                                                                                                                                                                                            | Kind      |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| `artist-lookup`, `petstore`, `playback-order`, `playback-sdk`, `podcast-api`, `queue-proxy`, `searcher`, `shuffle-api`, `www-artist`, `wayback-archive`, `wayback-archive-ingestion`, `wayback-archive-storage`, `wayback-search`, `backstage-demo`, `zensical-demo`, `backstage` | Component |
| `petstore`, `petstore-webhook`, `spotify`, `wayback-archive`, `wayback-search`                                                                                                                                                                                                    | API       |
| `artist-engagement-portal`, `audio-playback`, `podcast`                                                                                                                                                                                                                           | System    |
| `artists`, `audio`, `playback`                                                                                                                                                                                                                                                    | Domain    |
| `artists-db`                                                                                                                                                                                                                                                                      | Resource  |
| `acme-corp`, `infrastructure`, `backstage`, `boxoffice`, `team-a`, `team-b`, `team-c`, `team-d`, `guests`                                                                                                                                                                         | Group     |
| `guest` and the ACME team members                                                                                                                                                                                                                                                 | User      |
| `demo-template`                                                                                                                                                                                                                                                                   | Template  |
| `petstore-collection`, `petstore-webhook-collection`, `spotify-collection`, `wayback-archive-collection`, `wayback-search-collection`                                                                                                                                             | Bruno     |

Each OpenAPI entity carries its definition inline in `spec.definition`, rendered by the API Docs
plugin.

Each Bruno entity points `spec.url` at a collection in `examples/demo/collections/` on the `updating-demo-data`
branch of this repository, generated with the Bruno CLI from one of the five OpenAPI definitions,
and lists that API in `spec.partOf`.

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

| Command                     | Purpose                                                     |
| --------------------------- | ----------------------------------------------------------- |
| `yarn start`                | Run frontend and backend together                           |
| `yarn start:legacy`         | Run the legacy frontend (port 3010) and backend             |
| `yarn start:staging`        | Run frontend and backend as the staging instance            |
| `yarn start:legacy:staging` | Run the legacy frontend and backend as the staging instance |
| `yarn start:legacy-app`     | Run only the legacy frontend, against a running backend     |
| `yarn test`                 | Run tests for changed packages                              |
| `yarn test:all`             | Run all tests with coverage                                 |
| `yarn test:e2e`             | Run Playwright end-to-end tests                             |
| `yarn lint:all`             | Lint every package                                          |
| `yarn tsc`                  | Type-check the repository                                   |
| `yarn fix`                  | Apply Backstage CLI fixes and formatting                    |
| `yarn build:all`            | Build every package                                         |
| `yarn build-image`          | Build the backend Docker image                              |
| `yarn new`                  | Scaffold a new package via the Backstage CLI                |

To work on a single plugin in isolation with faster reloads, run `yarn start` inside that plugin's
directory. See the plugin READMEs for what that standalone harness does and does not include.

## End-to-end tests

`e2e-tests/` exercises the whole app — frontend, backend, catalog and both Bruno plugins — on both
frontend systems. UI specs call `failOnBrowserErrors()` from `@backstage/e2e-test-utils`.

```sh
GITHUB_TOKEN=$(gh auth token) yarn test:e2e
E2E_TARGETS=legacy yarn test:e2e
yarn test:e2e --grep @external
```

| Target   | Playwright projects | Frontend                         | URL                     |
| -------- | ------------------- | -------------------------------- | ----------------------- |
| `new`    | `new`, `api`        | `@usebruno/backstage-app`        | `http://localhost:7007` |
| `legacy` | `legacy`            | `@usebruno/backstage-app-legacy` | `http://localhost:7008` |

- Each target is a backend serving one production bundle (`app.packageName`) from its own origin,
  with its own in-memory database. `E2E_TARGETS` (default `new,legacy`) picks the targets. Outside
  CI, Playwright builds the frontend and starts the backend unless one is already running. The dev
  server on port 3000 is not used, because React development warnings fail `failOnBrowserErrors()`.
- The backends load `app-config.yaml`, `e2e-tests/config/app-config.e2e.yaml` and, for `legacy`,
  `e2e-tests/config/app-config.e2e.legacy.yaml`. The e2e config replaces the demo catalog with the
  files in `e2e-tests/catalog/` and enables the `oauth2Proxy` provider, so a spec can run as another
  user with `test.use({ user: 'bob' })`. It also sets `app.signInProviders: [guest, github]`, so the
  sign-in page shows the guest **Enter** button the specs click.
- The suite reads Bruno collections in `e2e-tests/collections/` from this repository on GitHub, through
  `bruno.collections` and a url location for `e2e-tests/catalog/github/catalog-info.yaml`. The
  repository is private, so `GITHUB_TOKEN` must be able to read it. `E2E_FIXTURE_REF` (default `main`) picks
  the branch or commit to read; push a branch and set it to test fixture changes. File descriptors in
  `e2e-tests/catalog/bruno/` always read `main`, except `qa-pinned-ref`, which reads a fixed commit.
- The e2e config enables permissions, which the public demo disables, with the demo policy in
  `packages/backend/src/permissionPolicy.ts`. The e2e users in `e2e-tests/catalog/org.yaml` cover each role: `guest` and `alice` (`bruno-admins`) can
  do everything, `bob` (`bruno-editors`) can edit but not add or delete, and `carol` (`bruno-viewers`)
  can only view. People using the demo sign in as `guest`.
- Tests tagged `@legacy-only` or `@new-only` run on one frontend. Every test except the ones tagged
  `@external` stubs the Bruno CDN; CI skips `@external`.
- Tests run on a single worker. Every write through the Bruno UI makes the entity provider replace
  its whole set of entities, and while that happens other entity pages briefly receive 404s from the
  catalog, which `failOnBrowserErrors()` reports as failures.
- Collections created by the tests are named `e2e-*` and are deleted after each test.
- `yarn lint:e2e` lints `e2e-tests/` with `eslint-plugin-playwright`.

## Publishing

Only the frontend and backend plugins are published, under the `@usebruno/` scope, as MIT-licensed
packages. `plugins/bruno-common` is private and is bundled into both plugins at build time through
`backstage.inline`, so it is never released on its own. The `packages/*` workspaces are marked
private and are never released. Release steps are documented in each plugin's README.
