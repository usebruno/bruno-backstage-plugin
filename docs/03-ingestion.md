# 3. Ingestion

[← Index](./README.md)

## Four paths into the catalog

```mermaid
flowchart TB
  subgraph Sources
    loc["catalog.locations / addLocation<br/>catalog-info.yaml in git"]
    file["catalog.locations type: file"]
    cfg["app-config: bruno.collections"]
    ui["Bruno UI → bruno_ui_collections"]
  end
  subgraph Catalog
    ul["UrlReaderProcessor<br/>(built-in)"]
    prov[BrunoCollectionEntityProvider]
    proc[BrunoKindProcessor]
    store[(final entities<br/>+ relations)]
  end
  loc --> ul --> proc
  file --> ul
  cfg --> prov
  ui -- "GET /collections" --> prov
  prov -- "applyMutation full" --> proc
  proc --> store
```

| Path                                                           | Origin       | Who creates it                           | Removed by                   |
| -------------------------------------------------------------- | ------------ | ---------------------------------------- | ---------------------------- |
| Descriptor in git (incl. [PR flow](./06-pull-request-flow.md)) | `descriptor` | Backstage's built-in location processing | Deleting the file / location |
| File location                                                  | `file`       | Built-in, `spec.url` mandatory           | Editing config               |
| `bruno.collections`                                            | `config`     | Provider                                 | Editing config               |
| UI                                                             | `ui`         | Provider, from plugin DB                 | `DELETE /collections/:name`  |

## Entity provider

[`BrunoEntityProvider.ts`](../plugins/bruno-backend/src/provider/BrunoEntityProvider.ts)

```mermaid
sequenceDiagram
  participant T as Scheduler (30 min)
  participant E as Events (bruno.collections)
  participant P as Provider
  participant R as bruno router
  participant C as Catalog
  T->>P: refresh()
  E->>P: refresh()
  Note over P: coalesce: if running,<br/>set rerun=true
  P->>R: GET /collections (service token)
  alt read fails, nothing cached
    P-->>P: skip run (protect UI rows)
  else read fails, cache exists
    P-->>P: use lastStored
  end
  P->>P: merge config + ui, normalise URL,<br/>validate name, dedupe (config wins)
  P->>C: applyMutation({type: full})
```

Key behaviour:

- **Triggers:** scheduled task (every 30 min, 3 min timeout) **and** `bruno.collections` events published by the router on add/update/delete.
- **Coalescing:** `refresh()` returns the in-flight promise and flags `rerun`; `drain()` loops until no rerun is pending. Bursts of events cause at most one extra run.
- **Full mutation safety:** a `full` mutation deletes by set difference. If the UI rows can't be read and none were cached in this process, the run is skipped so UI collections aren't wiped.
- **Name collisions:** case-insensitive. Config entries are listed first, so config wins over UI; the loser is logged with remediation advice (`disambiguationAdvice`).
- **Location key:** every entity uses `bruno-collection:BrunoCollectionEntityProvider`, so a git descriptor with the same ref conflicts instead of overwriting.

## Kind processor

[`BrunoKindProcessor.ts`](../plugins/bruno-backend/src/processor/BrunoKindProcessor.ts) runs for every `Bruno` entity, regardless of origin.

```mermaid
flowchart TB
  start([preProcessEntity]) --> url{resolve URL}
  url -- "spec.url" --> rl
  url -- "url location → ./" --> rl
  url -- "file location, no spec.url" --> err[InputError]
  rl["runtimeRefsFor(ref)<br/>GET /links?collection="] --> rc["probe.readCollection(url, cached)"]
  rc -- ok --> set["cache.set v1"] --> m{manifest?}
  rc -- "error + cache (not 404)" --> stale[use cached] --> m
  rc -- "error, no cache / 404" --> derived[annotations only]
  m -- no --> derived
  m -- yes --> merge["fill title/description/version<br/>set definition, requestCount<br/>set annotations"]
  merge --> same{unchanged?}
  same -- yes --> ret[return same object]
  same -- no --> new[return new entity]
  post([postProcessEntity]) --> rel["emit ownedBy/ownerOf<br/>partOf/hasPart"]
```

- **Per-entity cache:** `CatalogProcessorCache` key `v1` holds `{url, identity, treeEtag, snapshot}`. It feeds conditional reads ([see 4](./04-reading-collections.md#change-detection)).
- **Stale-while-error:** transient SCM errors keep the last good snapshot; `404` drops it.
- **Runtime links:** fetched per entity per processing pass. On failure, last-known refs for that entity are reused and a single "degraded" warning is logged until recovery.
- **Identity return:** returning the same object when nothing changed avoids needless entity rewrites.

## Pros / cons

| Choice                                               | Pros                                                                             | Cons                                                                   |
| ---------------------------------------------------- | -------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Provider for config + UI; built-in locations for git | Reuses Backstage's location machinery for git; provider handles non-file sources | Two ingestion engines to reason about                                  |
| `full` mutation                                      | Simple: provider state = desired state; deletions automatic                      | One bad read could wipe entities → needed the skip/lastStored guard    |
| Events + schedule                                    | Near-instant UI feedback; schedule is a safety net                               | Default events service is in-process; multi-replica needs an event bus |
| In-process coalescing                                | No duplicate concurrent runs per instance                                        | Not coordinated across replicas                                        |
| Processor enriches every origin                      | One code path for docs/metadata/relations                                        | Every pass may hit the SCM and the `/links` endpoint                   |
| Stale-while-error                                    | Entities don't flap during outages                                               | Data can be silently old; only logs show it                            |
