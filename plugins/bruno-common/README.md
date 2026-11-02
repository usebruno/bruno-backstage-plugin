# @usebruno/backstage-plugin-bruno-common

Shared code for the Bruno Backstage plugins: constants, config and entity types, and the permissions enforced by `@usebruno/backstage-plugin-bruno-backend`.

| Permission                | Type                        | Action   | Guards                           |
| ------------------------- | --------------------------- | -------- | -------------------------------- |
| `bruno.collection.create` | basic                       | `create` | `POST /collections`              |
| `bruno.collection.update` | resource (`catalog-entity`) | `update` | `POST /collections/:name/update` |
| `bruno.collection.delete` | resource (`catalog-entity`) | `delete` | `DELETE /collections/:name`      |

These routes also require `bruno.allowRuntimeWrites: true`; when it is false they are rejected whatever the policy allows.

The resource permissions are authorized against the Bruno collection's entity ref, so a policy can use the catalog's conditions, for example `catalogConditions.isEntityOwner`:

```ts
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
