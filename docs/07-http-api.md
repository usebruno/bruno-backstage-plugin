# 7. HTTP API

[← Index](./README.md)

Base path: `/api/bruno`. Router: [`router.ts`](../plugins/bruno-backend/src/router.ts). DTOs: [`bruno-common/src/types/api.ts`](../plugins/bruno-common/src/types/api.ts). Frontend client: [`BrunoClient.ts`](../plugins/bruno/src/api/BrunoClient.ts).

| Method & path                     | Caller                   | Runtime-writes gate | Permission                              | Purpose                           |
| --------------------------------- | ------------------------ | ------------------- | --------------------------------------- | --------------------------------- |
| `GET /health`                     | anyone (unauthenticated) | —                   | —                                       | Liveness                          |
| `GET /collections`                | user, service            | —                   | `catalog.entity.read` per row (filters) | List UI collections               |
| `POST /collections`               | user                     | ✅                  | `bruno.collection.create`               | Add UI collection                 |
| `POST /collections/probe`         | user                     | —                   | —                                       | Check URL for a manifest          |
| `POST /collections/pull-requests` | user                     | —                   | — (SCM + catalog enforce)               | Open descriptor PR                |
| `POST /collections/:name/update`  | user                     | ✅                  | `bruno.collection.update` (resource)    | Edit title/owner/partOf           |
| `DELETE /collections/:name`       | user                     | ✅                  | `bruno.collection.delete` (resource)    | Remove UI collection + links      |
| `GET /links`                      | **service only**         | —                   | —                                       | All links, or `?collection=` refs |
| `POST /links`                     | user                     | ✅                  | `bruno.link.create` (resource)          | Link APIs to a collection         |
| `DELETE /links?collection=&api=`  | user                     | ✅                  | `bruno.link.delete` (resource)          | Remove one link                   |
| `GET /entities/:ns/:name/docs`    | user (cookie), service   | —                   | catalog read (via user creds)           | HTML docs page                    |

## Validation rules

| Input               | Rule                                                                 |
| ------------------- | -------------------------------------------------------------------- |
| `name`              | Backstage entity name (≤63, `[a-zA-Z0-9]` separated by `-_.`)        |
| `title`             | non-blank, ≤255                                                      |
| `owner`             | entity ref, default kind `Group`, namespace `default`                |
| `partOf`, `apiRefs` | entity refs, default kind `API`; deduplicated; must exist in catalog |
| `url`               | must normalise via the SCM provider and contain a manifest           |

## Name availability (`assertNameAvailable`)

A new name must not exist in: the UI table (case-insensitive) → `bruno.collections` config → the catalog (`bruno:default/<name>`, checked with service credentials). Any hit is `409`.

## Error mapping

Errors are Backstage `@backstage/errors` types handled by `MiddlewareFactory.error()`:

| Error                     | Status |
| ------------------------- | ------ |
| `InputError`              | 400    |
| `AuthenticationError`     | 401    |
| `NotAllowedError`         | 403    |
| `NotFoundError`           | 404    |
| `ConflictError`           | 409    |
| `ServiceUnavailableError` | 503    |

`POST /collections/probe` is special: unreadable URLs return `400` with a typed body `{found:false, reason:'unreadable', message}`, which the client converts to a value instead of throwing.

## Pros / cons

| Pros                                                                   | Cons                                                                               |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Hand-written Express routes with typed DTOs shared via `bruno-common`  | No OpenAPI spec / generated client; request bodies are cast then validated by hand |
| `satisfies` on responses keeps server and DTOs in sync at compile time | Update uses `POST …/update` rather than `PATCH`                                    |
| Error messages explain _where_ to fix things (config vs git vs UI)     | Long messages are part of the contract tests rely on                               |
| Internal routes (`GET /links`) restricted to service principals        | `GET /collections` serves both users and the module, mixing concerns               |
