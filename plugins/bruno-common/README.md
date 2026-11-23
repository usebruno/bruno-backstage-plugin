# @usebruno/backstage-plugin-bruno-common

Internal shared code for the Bruno Backstage plugins: constants, config and entity types, permissions and catalog-info helpers.

This package is private and is never published. It sets `backstage.inline: true`, so the Backstage CLI bundles its code into `@usebruno/backstage-plugin-bruno` and `@usebruno/backstage-plugin-bruno-backend` when they are built.

- Never declare it as a dependency, in `dependencies` or `devDependencies`; the plugins import it without a declaration, as the `@backstage/no-undeclared-imports` lint rule requires for inlined packages.
- A package that imports it must declare this package's own dependencies itself, with the same version ranges, because they become dependencies of the built plugin.
- Host apps must not import it. The backend permissions are exported from `@usebruno/backstage-plugin-bruno-backend`; see its [README](../bruno-backend/README.md#permissions).
- To re-export a value that is built by a function call, such as a permission, from a plugin's public API, assign it to a new constant (as in `plugins/bruno-backend/src/permissions.ts`) instead of using `export { … } from`. A direct re-export copies the source initializer into the bundled `.d.ts`, which leaves it invalid; the constant lets TypeScript emit the type instead.
