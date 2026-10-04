# @usebruno/backstage-plugin-bruno-common

Shared code for the Bruno Backstage plugins: the permissions enforced by `@usebruno/backstage-plugin-bruno-backend`.

| Permission                | Type                        | Action   | Guards                                         |
| ------------------------- | --------------------------- | -------- | ---------------------------------------------- |
| `bruno.collection.create` | basic                       | `create` | `POST /collections`, `POST /collections/probe` |
| `bruno.collection.delete` | resource (`catalog-entity`) | `delete` | `DELETE /collections/:name`                    |
| `bruno.link.create`       | resource (`catalog-entity`) | `create` | `POST /links`                                  |
| `bruno.link.delete`       | resource (`catalog-entity`) | `delete` | `DELETE /links`                                |

The resource permissions are authorized against the Bruno collection's entity ref, so a policy can use the catalog's conditions, for example `catalogConditions.isEntityOwner`:

```ts
if (isPermission(request.permission, brunoLinkCreatePermission)) {
  return createCatalogConditionalDecision(
    request.permission,
    catalogConditions.isEntityOwner({
      claims: user?.identity.ownershipEntityRefs ?? [],
    }),
  );
}
```

`GET /collections` only returns the collections whose entity the caller may read (`catalog.entity.read`), and the docs page reads the entity with the caller's credentials, so both follow the catalog's read policy.
