# Bruno Backend Plugin for Backstage

The backend for the [Bruno plugin for Backstage](https://github.com/usebruno/bruno-backstage-plugin#readme). It reads your Bruno collections from Git and adds them to the Backstage catalog.

[Live demo](https://backstage.usebruno.com) | [Documentation](https://docs.usebruno.com/integrations/backstage/overview)

## What it does

- Adds Bruno collections to the catalog, with their owner and the APIs they cover
- Reads collections from GitHub, GitLab and Bitbucket Cloud, including private repositories
- Serves the collection previews shown in Backstage
- Controls who can add, edit and delete collections

Install it together with the frontend plugin, [`@usebruno/backstage-plugin`](https://www.npmjs.com/package/@usebruno/backstage-plugin).

## Installation

From your Backstage root:

```sh
yarn --cwd packages/backend add @usebruno/backstage-plugin-backend
```

Add the plugin and its catalog module to your backend. You need both:

```ts
// packages/backend/src/index.ts
import { catalogModuleBruno } from '@usebruno/backstage-plugin-backend';

backend.add(import('@usebruno/backstage-plugin-backend'));
backend.add(catalogModuleBruno);
```

Add `Bruno` to the kinds your catalog allows:

```yaml
# app-config.yaml
catalog:
  rules:
    - allow: [Component, System, API, Resource, Location, Bruno]
```

## Configuration

All settings are optional.

| Key                        | Default | Description                                                                                                        |
| -------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------ |
| `bruno.collections`        | `[]`    | Collections to add to the catalog from config                                                                      |
| `bruno.allowRuntimeWrites` | `false` | Lets users add, edit and delete collections directly in Backstage. When `false`, they can only open a pull request |
| `bruno.cacheTtlSeconds`    | `1800`  | How long a collection is cached before the plugin checks Git again                                                 |
| `bruno.failureTtlSeconds`  | `60`    | How long a failed read is cached before the plugin tries again                                                     |

Example:

```yaml
# app-config.yaml
bruno:
  collections:
    - type: url
      name: payments
      url: https://github.com/acme/apis/tree/main/collections/payments
      owner: group:default/team-payments
      partOf: [api:default/payments-api]
```

`type`, `name` and `url` are required. `title`, `owner` and `partOf` are optional. The `url` points to the folder that holds `opencollection.yml` or `bruno.json`.

## Git access

The plugin uses the [`integrations`](https://backstage.io/docs/integrations/) already in your `app-config.yaml`:

```yaml
# app-config.yaml
integrations:
  github:
    - host: github.com
      token: ${GITHUB_TOKEN}
```

- Public GitHub repositories work without a token, but GitHub limits you to 60 requests an hour.
- Private repositories, GitLab and Bitbucket Cloud need an `integrations` entry.
- A GitHub fine-grained token needs read access to **Contents** and **Metadata**.

To let users open pull requests from Backstage, set up the [GitHub auth provider](https://backstage.io/docs/auth/github/provider). Each pull request is opened with the user's own GitHub account.

## Permissions

These permissions apply when `bruno.allowRuntimeWrites` is `true`. When it is `false`, all three actions are refused.

| Permission                | Controls                                 |
| ------------------------- | ---------------------------------------- |
| `bruno.collection.create` | Adding a collection in Backstage         |
| `bruno.collection.update` | Editing a collection added in Backstage  |
| `bruno.collection.delete` | Deleting a collection added in Backstage |

> [!IMPORTANT]
> Turn on the Backstage [permission framework](https://backstage.io/docs/permissions/overview) before you set `allowRuntimeWrites` to `true`. Without it, every signed-in user can add, edit and delete these collections.

Import the permissions to use them in your policy. This example lets only a collection's owner delete it:

```ts
import { brunoCollectionDeletePermission } from '@usebruno/backstage-plugin-backend';

if (isPermission(request.permission, brunoCollectionDeletePermission)) {
  return createCatalogConditionalDecision(
    request.permission,
    catalogConditions.isEntityOwner({
      claims: user?.info.ownershipEntityRefs ?? [],
    }),
  );
}
```

The package also exports `brunoCollectionCreatePermission`, `brunoCollectionUpdatePermission` and `brunoPermissions`, which holds all three. Who can view a collection follows your catalog's read permissions.

## Contributing

See [CONTRIBUTING.md](https://github.com/usebruno/bruno-backstage-plugin/blob/main/CONTRIBUTING.md).

## License

[MIT](https://github.com/usebruno/bruno-backstage-plugin/blob/main/plugins/bruno-backend/LICENSE)
