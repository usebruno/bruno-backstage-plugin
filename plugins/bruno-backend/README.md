# Bruno Backstage Backend Plugin

The backend for the Bruno Backstage plugin. The plugin registers the Bruno permissions, keeps the collections added from the Bruno UI in its database, and serves the `/api/bruno` routes that list, probe, add, update and delete those collections and render a Bruno entity's collection docs. The `catalogModuleBruno` catalog module adds the `Bruno` kind processor, which reads each collection's `opencollection.yml` or `bruno.json` from `spec.url` and emits the ownership and `spec.partOf` relations, and an entity provider that creates Bruno entities from `bruno.collections` in config and from the UI-added collections.

The frontend is [`@usebruno/backstage-plugin-bruno`](https://github.com/usebruno/bruno-backstage-plugin/blob/main/plugins/bruno/README.md). The [bruno-backstage-plugin](https://github.com/usebruno/bruno-backstage-plugin) repository has a complete Backstage app with both plugins installed that you can refer to.

You can try the plugin live at [backstage.usebruno.com](https://backstage.usebruno.com), and the full documentation is in the [Bruno docs](https://docs.usebruno.com/integrations/backstage/overview).

## Installation

This plugin is installed via the `@usebruno/backstage-plugin-bruno-backend` package. To install it to your backend package, run the following command:

```bash
# From your root directory
yarn --cwd packages/backend add @usebruno/backstage-plugin-bruno-backend
```

Then add the plugin and its catalog module to your backend in `packages/backend/src/index.ts`:

```ts
import { catalogModuleBruno } from '@usebruno/backstage-plugin-bruno-backend';

const backend = createBackend();
// ...
backend.add(import('@usebruno/backstage-plugin-bruno-backend'));
backend.add(catalogModuleBruno);
```

## Permissions

The plugin registers three permissions, exported from this package as `brunoPermissions`, `brunoCollectionCreatePermission`, `brunoCollectionUpdatePermission` and `brunoCollectionDeletePermission`:

| Permission                | Type                        | Action   | Guards                           |
| ------------------------- | --------------------------- | -------- | -------------------------------- |
| `bruno.collection.create` | basic                       | `create` | `POST /collections`              |
| `bruno.collection.update` | resource (`catalog-entity`) | `update` | `POST /collections/:name/update` |
| `bruno.collection.delete` | resource (`catalog-entity`) | `delete` | `DELETE /collections/:name`      |

These routes also require `bruno.allowRuntimeWrites: true`; when it is false they are rejected whatever the policy allows.

The resource permissions are authorized against the Bruno collection's entity ref, so a policy can use the catalog's conditions, for example `catalogConditions.isEntityOwner`:

```ts
import { brunoCollectionDeletePermission } from '@usebruno/backstage-plugin-bruno-backend';

if (isPermission(request.permission, brunoCollectionDeletePermission)) {
  return createCatalogConditionalDecision(
    request.permission,
    catalogConditions.isEntityOwner({
      claims: user?.info.ownershipEntityRefs ?? [],
    }),
  );
}
```

`GET /collections` only returns the collections whose entity the caller may read (`catalog.entity.read`), and the collection view (`GET /entities/:namespace/:name/docs`) reads the entity with the caller's credentials, so both follow the catalog's read policy.

## Development

This plugin backend can be started in a standalone mode from directly in this
package with `yarn start`. It is a limited setup that is most convenient when
developing the plugin backend itself.

If you want to run the entire project, including the frontend, run `yarn start` from the root of the [bruno-backstage-plugin](https://github.com/usebruno/bruno-backstage-plugin) repository.

## License

[MIT](https://github.com/usebruno/bruno-backstage-plugin/blob/main/plugins/bruno-backend/LICENSE)
