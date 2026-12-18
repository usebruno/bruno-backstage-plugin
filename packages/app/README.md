# Bruno Backstage Frontend App

The frontend of the Bruno Backstage demo instance.

This package is **private and never published**. It exists to host the Bruno frontend plugin so it
can be demonstrated in a running Backstage app. The published plugin lives in
[`plugins/bruno`](../../plugins/bruno/README.md).

## Requirements

Inherited from the repository root — Node.js 22 or 24, Yarn 4.13.0, Backstage 1.54.0. See the
[contributing guide](../../CONTRIBUTING.md#run-the-demo). There are no additional requirements for the frontend.

## Running

From the repository root, which starts the frontend and backend together:

```sh
yarn start
```

The app is served at http://localhost:3000 and expects the backend at http://localhost:7007.

To run only the frontend, from this directory:

```sh
yarn start
```

This serves the app alone. It still needs a backend on port 7007, so it is only useful when one is
already running — otherwise use the root command.

## How it is built

This app uses Backstage's [new frontend system](https://backstage.io/docs/frontend-system/architecture/index).
`src/App.tsx` is deliberately small:

```tsx
export default createApp({
  features: [
    catalogPlugin,
    navModule,
    homeModule,
    signInModule,
    brunoAppModule,
    brunoCatalogModule,
  ],
});
```

Most plugins are not listed there. Because `app-config.yaml` sets `app.packages: all`, the Backstage
CLI bundler scans this package's `dependencies` and auto-loads every one whose `backstage.role` is
`frontend-plugin` or `frontend-plugin-module`, so **adding a plugin to `package.json` is enough to
load it** — including the Bruno `FrontendPlugin`, the default export of
`@usebruno/backstage-plugin/alpha`.

Only features the bundler cannot discover need to appear in `features`, which in practice means
modules — `navModule`, `homeModule` and `signInModule` from this package, and `brunoAppModule` and
`brunoCatalogModule` from `@usebruno/backstage-plugin/alpha`. `catalogPlugin` is listed too,
but that entry is redundant: `@backstage/plugin-catalog` is a dependency of this package and is
already auto-discovered, both its main and `./alpha` exports.

To see exactly what was discovered on the last build, read the generated file:

```sh
node_modules/__backstage-autodetected-plugins__.js
```

### Layout

```
src/
  App.tsx            App definition (see above)
  index.tsx          Entry point
  modules/
    nav/             Sidebar and logo overrides
    home/            Home page composition
```

### Customising

- **Add a plugin** — add the dependency to `package.json`; discovery handles the rest.
- **Change the sidebar** — edit `src/modules/nav/Sidebar.tsx`.
- **Change page layout or routes** — use the `app.extensions` block in `app-config.yaml`. The demo
  already uses it to mount the catalog at `/` instead of `/catalog` and to configure the home page
  widgets. Prefer this over code changes; it is how the new frontend system is meant to be
  configured.

## Testing

```sh
yarn test          # unit tests for this package
yarn lint          # lint this package
```

End-to-end tests are Playwright-based and run from the repository root with `yarn test:e2e`.
