# Contributing to the Bruno Plugin for Backstage

Thanks for helping improve the plugin. This guide covers running the demo, working on the plugins and opening a pull request.

Just want to use the plugin? Start with the [README](README.md).

## Table of Contents

- [Run the demo](#run-the-demo)
- [Work on the plugins](#work-on-the-plugins)
- [Sign-in and permissions](#sign-in-and-permissions)
- [Open a pull request](#open-a-pull-request)
- [Repository layout](#repository-layout)
- [Commands](#commands)
- [The demo catalog](#the-demo-catalog)
- [End-to-end tests](#end-to-end-tests)
- [Publishing](#publishing)

## Run the demo

You need:

- Node.js 22 or 24
- Yarn 4.13.0, which `corepack enable` sets up for you
- Docker, only to generate TechDocs or run the demo in a container

From the repository root:

```sh
corepack enable
yarn install
cp .env.example .env
yarn start
```

Open http://localhost:3000. The backend runs on http://localhost:7007, and you are signed in as a guest.

The demo reads its catalog from GitHub. Set `GITHUB_TOKEN` in `.env` to avoid the limit of 60 requests an hour.

To run the demo on the legacy frontend system, use `yarn start:legacy` and open http://localhost:3010.

## Work on the plugins

The demo apps install the published plugins from npm, so they don't pick up your local changes by default. To run the demo with your local code:

1. In these three files, change the plugin's version to `workspace:^`:

   | File                               | Package to change                    |
   | ---------------------------------- | ------------------------------------ |
   | `packages/app/package.json`        | `@usebruno/backstage-plugin`         |
   | `packages/app-legacy/package.json` | `@usebruno/backstage-plugin`         |
   | `packages/backend/package.json`    | `@usebruno/backstage-plugin-backend` |

   For example, in `packages/app/package.json`:

   ```json
   "@usebruno/backstage-plugin": "workspace:^"
   ```

2. Install and start the demo:

   ```sh
   yarn install
   yarn start
   ```

Don't commit these version changes or the `yarn.lock` changes that come with them.

To work on one plugin by itself, run `yarn start` in its folder. The frontend plugin still needs a running backend.

### How the demo loads the plugins

- **Frontend:** `app.packages: all` in `app-config.yaml` makes Backstage load every frontend plugin listed in `packages/app/package.json`. `src/App.tsx` adds only what Backstage can't find by itself, such as `brunoAppModule` and `brunoCatalogModule`.
- **Backend:** every plugin is added by hand in `packages/backend/src/index.ts`.

## Sign-in and permissions

By default, the demo signs you in as a guest and turns permissions off. To work on sign-in, permissions or pull requests from Backstage, run it with GitHub sign-in and permissions turned on:

|             | Default             | With sign-in and permissions                  |
| ----------- | ------------------- | --------------------------------------------- |
| Command     | `yarn start`        | `yarn start:staging`                          |
| Config      | `app-config.yaml`   | `app-config.yaml` + `app-config.staging.yaml` |
| Sign-in     | Automatic, as guest | Guest or GitHub                               |
| Permissions | Off                 | On                                            |

To set up GitHub sign-in:

1. Create a [GitHub OAuth app](https://backstage.io/docs/auth/github/provider) with the callback URL `http://localhost:7007/api/auth/github/handler/frame`.
2. Add its ID and secret to `.env`:

   ```sh
   AUTH_GITHUB_CLIENT_ID=<client ID>
   AUTH_GITHUB_CLIENT_SECRET=<client secret>
   ```

3. Run `yarn start:staging`, or `yarn start:legacy:staging` for the legacy frontend system.

The permission rules are in `packages/backend/src/permissionPolicy.ts`. Change them there to test what different users can do.

## Open a pull request

1. Create a branch from `main`.
2. Add or update tests for your change.
3. Run the same checks as CI:

   ```sh
   yarn lint:all
   yarn prettier:check
   yarn tsc
   yarn test:all
   ```

4. Open the pull request, and add screenshots if you changed the UI.

If you changed how people install or configure a plugin, update its README too.

## Repository layout

| Path                    | What it is                                                                               |
| ----------------------- | ---------------------------------------------------------------------------------------- |
| `plugins/bruno`         | Frontend plugin, published as `@usebruno/backstage-plugin`                               |
| `plugins/bruno-backend` | Backend plugin, published as `@usebruno/backstage-plugin-backend`                        |
| `plugins/bruno-common`  | [Shared code](plugins/bruno-common/README.md), built into both plugins and not published |
| `packages/app`          | [Demo app](packages/app/README.md) on the new frontend system                            |
| `packages/app-legacy`   | [Demo app](packages/app-legacy/README.md) on the legacy frontend system                  |
| `packages/backend`      | [Demo backend](packages/backend/README.md)                                               |
| `e2e-tests`             | Playwright tests for the whole app                                                       |
| `app-config*.yaml`      | Config for the demo, the legacy app, sign-in and permissions, and production             |

## Commands

| Command             | What it does                               |
| ------------------- | ------------------------------------------ |
| `yarn start`        | Run the demo on the new frontend system    |
| `yarn start:legacy` | Run the demo on the legacy frontend system |
| `yarn test`         | Run tests for changed packages             |
| `yarn test:all`     | Run all tests with coverage                |
| `yarn test:e2e`     | Run the end-to-end tests                   |
| `yarn lint:all`     | Lint every package                         |
| `yarn lint:e2e`     | Lint the end-to-end tests                  |
| `yarn tsc`          | Check types                                |
| `yarn fix`          | Fix lint and formatting problems           |
| `yarn build:all`    | Build every package                        |
| `yarn build-image`  | Build the backend Docker image             |

## The demo catalog

The demo's APIs, teams and collections live in [bruno-backstage-plugin-demo-data](https://github.com/usebruno/bruno-backstage-plugin-demo-data). To change them, open a pull request there. The demo picks up changes from `main` without a redeploy.

It loads collections in two ways, to show both:

- **From `catalog-info.yaml` files:** Spotify Web API, Music Discovery, and Playlists & Library
- **From `bruno.collections` in `app-config.yaml`:** Spotify Playback, Podcasts and Ads Campaigns

Changes can take a while to show up. To refresh the catalog right away:

```sh
TOKEN=$(curl -s -X POST http://localhost:7007/api/auth/guest/refresh | jq -r .backstageIdentity.token)
curl -s "http://localhost:7007/api/catalog/entities?filter=kind=location" -H "Authorization: Bearer $TOKEN" \
  | jq -r '.[] | select(.spec.target // "" | test("bruno-backstage-plugin-demo-data")) | "location:default/\(.metadata.name)"' \
  | xargs -I{} curl -s -X POST http://localhost:7007/api/catalog/refresh \
      -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -d '{"entityRef":"{}"}'
```

## End-to-end tests

```sh
yarn test:e2e
```

The tests run on both frontend systems. To run only one, set `E2E_TARGETS`:

```sh
E2E_TARGETS=legacy yarn test:e2e
```

| Target   | App                              | URL                     |
| -------- | -------------------------------- | ----------------------- |
| `new`    | `@usebruno/backstage-app`        | `http://localhost:7007` |
| `legacy` | `@usebruno/backstage-app-legacy` | `http://localhost:7008` |

**Setup**

- Set `GITHUB_TOKEN`, for example with `GITHUB_TOKEN=$(gh auth token) yarn test:e2e`. The tests read collections from this repository on GitHub.
- Playwright builds the app and starts the backend for you, unless one is already running.
- To test changes to the files in `e2e-tests/collections/`, push your branch and set `E2E_FIXTURE_REF` to its name. The default is `main`.

**Test users**

Permissions are turned on for these tests. Pick a user with `test.use({ user: 'bob' })`.

| User             | Can do                                  |
| ---------------- | --------------------------------------- |
| `guest`, `alice` | Everything                              |
| `bob`            | Edit collections, but not add or delete |
| `carol`          | View only                               |

**Writing tests**

- Name any collection your test creates `e2e-*`. It is deleted after the test.
- Call `failOnBrowserErrors()` in UI tests.
- Use the tags `@new-only` and `@legacy-only` for tests that run on one frontend system.
- Use the tag `@external` for tests that load the real Bruno CDN. CI skips them.
- Keep the tests on a single worker. Adding or editing a collection briefly affects other pages, which can fail tests running at the same time.

## Publishing

Maintainers publish `@usebruno/backstage-plugin` and `@usebruno/backstage-plugin-backend` to npm. Nothing else in this repository is published.

After a release, update the plugin versions in `packages/app`, `packages/app-legacy` and `packages/backend` so the demo uses the new release.
