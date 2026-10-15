# 5. Runtime writes

[← Index](./README.md)

"Runtime writes" means state stored in the **plugin's database** rather than git or config: UI-created collections and runtime API links. Gated by `bruno.allowRuntimeWrites` (default `false`).

## Data model

```mermaid
erDiagram
  bruno_ui_collections {
    text name PK
    text title
    text url
    text owner "declared NOT NULL"
    text part_of "comma-joined API refs"
    text created_by
    text created_at "ISO string"
  }
  bruno_runtime_links {
    text collection_ref PK
    text api_ref PK
    text created_by
    text created_at
  }
```

- Stores: [`uiCollectionStore.ts`](../plugins/bruno-backend/src/store/uiCollectionStore.ts), [`runtimeLinksStore.ts`](../plugins/bruno-backend/src/store/runtimeLinksStore.ts).
- No migrations. [`lazyTable.ts`](../plugins/bruno-backend/src/store/lazyTable.ts) creates a table on first write and caches existence; reads on a missing table return empty.
- Names are matched case-insensitively (`lower(name) = ?`), but the PK is case-sensitive.
- `bruno_runtime_links` is not tied to `bruno_ui_collections`; links can target **any** Bruno entity (descriptor, config or UI).

## Write gate

```mermaid
flowchart LR
  req[write request] --> g1{"router:<br/>allowRuntimeWrites?"}
  g1 -- no --> e403[NotAllowedError]
  g1 -- yes --> perm{permission}
  perm -- deny --> e403b[NotAllowedError]
  perm -- allow --> store
  store --> g2{"store:<br/>allowRuntimeWrites?"}
  g2 -- no --> noop[silent no-op]
  g2 -- yes --> db[(DB)]
```

- The flag is read from config **on every call**, not at startup, so a config reload takes effect live.
- Checked twice: router (user-facing error) and store (defence in depth).
- Reads are **not** gated: turning the flag off freezes existing UI collections and links rather than deleting them.
- Frontend reads the same key (`@visibility frontend`) to hide the "Add directly to catalog" option.

## UI collection lifecycle

```mermaid
sequenceDiagram
  actor U as User
  participant FE as Frontend
  participant R as Router
  participant DB as bruno_ui_collections
  participant EV as Events
  participant P as Provider
  participant C as Catalog
  U->>FE: Create Bruno Entity
  FE->>R: POST /collections
  R->>R: gate, permission, validate name/title/owner/partOf
  R->>R: probe URL (must have manifest)
  R->>C: partOf APIs exist? name free in catalog?
  R->>DB: insert
  R->>EV: publish bruno.collections {name}
  R-->>FE: 201 {entityRef}
  EV->>P: refresh()
  P->>R: GET /collections
  P->>C: applyMutation(full)
```

Update (`POST /collections/:name/update`) and delete (`DELETE /collections/:name`) follow the same pattern. Delete also drops the collection's runtime links (best effort). Only fields that actually changed are written, and an event is only published when something changed.

## Runtime links

```mermaid
sequenceDiagram
  participant FE as Client
  participant R as Router
  participant DB as bruno_runtime_links
  participant C as Catalog
  participant K as Processor
  FE->>R: POST /links {collectionRef, apiRefs}
  R->>C: collection exists & kind Bruno?
  R->>C: all APIs exist?
  R->>R: not already in spec.partOf? not already linked?
  R->>DB: insert rows
  R->>C: refreshEntity(collectionRef)
  C->>K: process entity
  K->>R: GET /links?collection=
  K->>K: annotation runtime-part-of → partOf relations
```

- Links declared in `spec.partOf` are rejected with `409` — git stays the primary source.
- `refreshEntity` is best-effort; on failure the relation appears on the next normal processing cycle.
- The frontend client exposes `linkApis` / `unlinkApi`, but **no UI uses them yet**.

## Pros / cons

| Choice                                    | Pros                                                  | Cons                                                                                                            |
| ----------------------------------------- | ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Opt-in flag, default off                  | Git-first by default; admins choose to allow DB state | Two sources of truth when enabled; UI state isn't reviewed or versioned                                         |
| Flag read on each call                    | Hot-reloadable; no restart                            | Small per-request cost; can't cache decision                                                                    |
| Double gate (router + store)              | Store can't be misused by future callers              | Store silently no-ops, which can hide bugs                                                                      |
| Lazy table creation, no migrations        | Zero setup; no table if feature unused                | No schema evolution path; DDL races handled ad hoc; constraint drift (see [owner column](./11-known-issues.md)) |
| `part_of` as comma string                 | Simple, portable across SQLite/Postgres               | No referential integrity; can't query by API; breaks if a ref contains `,`                                      |
| Separate links table for any Bruno entity | Lets users link git-defined collections without a PR  | Links live outside git; can be stale after renames                                                              |
| Event to provider after write             | Entity appears in seconds                             | Event delivery is best-effort; falls back to the 30-min schedule                                                |
