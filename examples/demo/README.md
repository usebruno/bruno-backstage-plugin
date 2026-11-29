# Demo catalog data

Catalog entities served by the demo, copied from the data behind
[demo.backstage.io](https://demo.backstage.io). The folders mirror the source repositories.

| Folder                                                             | Source                                                                                                                      | Commit                                     |
| ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| `catalog-model/`                                                   | [backstage/backstage](https://github.com/backstage/backstage) `packages/catalog-model/examples`                             | `705ea19f788c9cd9607ebfe0e82c52092bc3fe77` |
| `backstage/`                                                       | [backstage/backstage](https://github.com/backstage/backstage) `catalog-info.yaml`                                           | `705ea19f788c9cd9607ebfe0e82c52092bc3fe77` |
| `backstage-demo/`                                                  | [backstage/demo](https://github.com/backstage/demo) `catalog-info.yaml`, `demo-template/template/`                          | `88289f9789c597d4738ad1ced2f0f2c3be5379ba` |
| `spec.definition` of `catalog-model/apis/spotify-api.yaml`         | [APIs-guru/openapi-directory](https://github.com/APIs-guru/openapi-directory) `APIs/spotify.com/2021.4.2/openapi.yaml`      | `dab6854d4d599aafb0eb36e6c7ae1fe0c37509b7` |
| `spec.definition` of `catalog-model/apis/wayback-archive-api.yaml` | [APIs-guru/openapi-directory](https://github.com/APIs-guru/openapi-directory) `APIs/archive.org/wayback/1.0.0/openapi.yaml` | `f04b8d0bcd39c52e1cf3ad7a5fe744709832ae49` |
| `spec.definition` of `catalog-model/apis/wayback-search-api.yaml`  | [APIs-guru/openapi-directory](https://github.com/APIs-guru/openapi-directory) `APIs/archive.org/search/1.0.0/openapi.yaml`  | `f04b8d0bcd39c52e1cf3ad7a5fe744709832ae49` |
| `local/`, `bruno-entities/`, `collections/`                        | This repository                                                                                                             |                                            |

## Licences

Files from backstage/backstage and backstage/demo are Copyright The Backstage Authors and licensed
under the [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0). The OpenAPI
definitions from APIs-guru/openapi-directory are published under
[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

## Changes from the sources

- TechDocs source annotations are removed, because the docs are not copied.
- The OpenAPI definitions of `petstore`, `petstore-webhook`, `spotify`, `wayback-archive` and
  `wayback-search` are inlined in `spec.definition`. The catalog cannot resolve a relative `$text`
  from a `file` location, and the upstream definitions of the last three are remote.
- Only the OpenAPI APIs are kept. The `streetlights`, `hello-world`, `hello-world-trpc`,
  `starwars-graphql`, `backstage-mcp-server` and `github-mcp-server` APIs are removed, and the
  `petstore` component no longer provides `streetlights` and `hello-world`.
- Owners `backstage/maintainers` and `CNCF` point at the `backstage` group.
- `user:default/guest` is also a member of the `guests` group, defined in `local/entities.yaml`.
- The AI resource examples and the Kubernetes demo component are not included.

## Bruno collections

`collections/<api>/` holds a Bruno collection for each API, generated with Bru CLI 1.16.0 from the
API entity's `spec.definition`, saved to `<api>.yaml`. The CLI writes the collection to a folder
named after the collection, which is then renamed to `<api>`:

```sh
bru import openapi --source <api>.yaml --output <tmp> --collection-name "<Title>"
mv "<tmp>/<Title>" examples/demo/collections/<api>
```

| `<api>`            | `<Title>`          |
| ------------------ | ------------------ |
| `petstore`         | `Petstore`         |
| `petstore-webhook` | `Petstore Webhook` |
| `spotify`          | `Spotify Web API`  |
| `wayback-archive`  | `Wayback Archive`  |
| `wayback-search`   | `Wayback Search`   |

Before the import, two definitions are adjusted in the saved copy only:

- `petstore-webhook` only has `webhooks`, which the CLI cannot import. `webhooks.newPet` is copied
  to `paths./newPet` with the summary `Send a new pet`, and the `servers` of `petstore` are added so
  the collection gets the same `baseUrl` environment.
- The `wayback-archive` operations have no summary, so the CLI would name the requests after their
  path. They get the summaries `Get the closest snapshot of a URL` (GET) and
  `Get the closest snapshots of several URLs` (POST).

`bruno-entities/bruno-collections.yaml` points each `Bruno` entity at its folder on the
`updating-demo-data` branch of this repository.
