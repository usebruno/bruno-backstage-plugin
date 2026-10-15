# 10. Decisions (pros & cons)

[← Index](./README.md)

Each entry: **decision**, why, pros, cons, alternatives considered. Ordered roughly from foundational to detail.

---

## D1. A dedicated `Bruno` entity kind

Collections are `kind: Bruno`, `usebruno.com/v1alpha1`, not `Component`/`Resource`/`API`.

| Pros                                       | Cons                                                    |
| ------------------------------------------ | ------------------------------------------------------- |
| Own JSON schema & validation               | Must be added to `catalog.rules` allow-list             |
| Dedicated icon, cards, dashboard filter    | Other plugins (scorecards, TechInsights…) don't know it |
| Clear meaning: "a runnable API collection" | `v1alpha1` signals instability to adopters              |

**Alternatives:** `Resource` with `spec.type: bruno-collection` (no custom schema, weaker UX); annotation on `API` entities (no standalone ownership or relations).

---

## D2. One backend package, two features

`bruno-backend` exports `brunoPlugin` (REST + DB) and `catalogModuleBruno` (provider + processor).

| Pros                                                                   | Cons                                                      |
| ---------------------------------------------------------------------- | --------------------------------------------------------- |
| Follows Backstage's "catalog extensions live in a catalog module" rule | Adopters must add both; missing the module fails silently |
| Shared code (probe, SCM, schema) without a 4th package                 | Module and plugin can't share in-memory state             |

**Alternatives:** separate `bruno-backend-module-catalog` package (cleaner boundaries, more packages to publish).

---

## D3. Catalog module reads plugin state over HTTP

Provider calls `GET /collections`; processor calls `GET /links?collection=` with service tokens via `discovery`.

| Pros                                                     | Cons                                                             |
| -------------------------------------------------------- | ---------------------------------------------------------------- |
| Respects plugin DB isolation (each plugin owns its DB)   | Extra network hop and auth per call                              |
| Plugin and module can be deployed on different instances | Processor makes **one request per Bruno entity per pass**        |
| Permission filtering on `/collections` applies uniformly | Failures need fallbacks (`lastStored`, `lastKnownRefs`)          |
|                                                          | `GET /collections` response is untyped on the reader side (TODO) |

**Alternatives:** module gets its own `database` client to the same tables (breaks isolation); push model — plugin writes entities via `catalog.addLocation`/provider connection (couples plugin to catalog internals); a bulk `/links` read per provider run (fewer calls, staler).

---

## D4. Git first; runtime writes opt-in

`bruno.allowRuntimeWrites` defaults to `false`. PR flow is labelled "recommended".

| Pros                                                   | Cons                                                     |
| ------------------------------------------------------ | -------------------------------------------------------- |
| Reviewed, versioned, portable descriptors by default   | When enabled, there are four sources of truth to debug   |
| Admins can allow quick UI onboarding when they want it | UI state is invisible to git history and other instances |
| Disabling freezes (not deletes) existing UI data       | Frozen data can't be cleaned up without re-enabling      |

---

## D5. Entity provider: `full` mutations, events + schedule

Provider merges config + UI rows and emits a full set. Triggered by a 30‑min scheduled task and by `bruno.collections` events. (Replaced a custom scheduler in `3fb4097`.)

| Pros                                           | Cons                                                                    |
| ---------------------------------------------- | ----------------------------------------------------------------------- |
| Desired-state semantics; deletes are automatic | A partial read could delete everything → guarded by skip/`lastStored`   |
| UI changes appear in seconds                   | Default events service is in-process; multi-instance needs a shared bus |
| Coalescing prevents overlapping runs           | Coalescing is per process, not cluster-wide                             |
| Scheduled task is the safety net               | 30‑min interval is hard-coded                                           |

**Alternatives:** `delta` mutations (no wipe risk, but must track removals); polling only (simpler, slow UX).

---

## D6. Processor enriches every `Bruno` entity and stores docs on it

`preProcessEntity` reads the collection, fills metadata, writes `spec.definition` (OpenCollection YAML) and `spec.requestCount`.

| Pros                                               | Cons                                                                 |
| -------------------------------------------------- | -------------------------------------------------------------------- |
| Single code path for all origins                   | Large YAML stored in the catalog DB and returned with entity fetches |
| Docs survive SCM outages; served without SCM calls | Search/collators index big entities unless excluded                  |
| Read access to docs = read access to entity        | Processor work grows with collection size × catalog refresh rate     |
| Returns the same object when unchanged → no churn  | `definition` authored by users is always overwritten                 |

**Alternatives:** store definitions in the plugin DB/cache and render on demand (smaller entities, extra store); generate in CI and commit (no runtime cost, needs pipelines).

---

## D7. Runtime links: own table → annotation → relations

Links are rows in `bruno_runtime_links`; the processor copies them into `usebruno.com/runtime-part-of`, and `postProcessEntity` emits relations from `spec.partOf ∪ annotation`.

| Pros                                                | Cons                                                       |
| --------------------------------------------------- | ---------------------------------------------------------- |
| Link any collection (even git-defined) without a PR | Relationship lives outside git                             |
| Relation code stays uniform                         | Derived state in an annotation (string, comma-joined)      |
| `refreshEntity` gives near-instant effect           | Refresh is best-effort; otherwise waits for the next cycle |
| Rejects duplicates of `spec.partOf`                 | No frontend UI for linking yet                             |

---

## D8. Own `ScmProvider` layer over Backstage integrations

URL grammar, default-branch, existence and identity checks per host; reading itself still goes through `UrlReader`.

| Pros                                              | Cons                                                    |
| ------------------------------------------------- | ------------------------------------------------------- |
| Uniform URLs across GitHub/GitLab/Bitbucket Cloud | Three implementations to maintain                       |
| Reuses integration credentials; no new secrets    | Unknown hosts fall back to GitHub, producing odd errors |
| Clear, actionable configuration errors            | Refs with `/` unsupported; Bitbucket Server unsupported |

---

## D9. Two caches for two jobs

- Router probe: Backstage `CacheService`, TTL from config, negative caching, stale-on-error. (Replaced an in-memory LRU in `2f5435e`/`358b67c`.)
- Processor: `CatalogProcessorCache` per entity.

| Pros                                                        | Cons                                                              |
| ----------------------------------------------------------- | ----------------------------------------------------------------- |
| `CacheService` is shared across instances (Redis/memcache)  | Two strategies to understand                                      |
| Processor cache is scoped to the entity and cleaned with it | Module's probe has no `CacheService`; `probe()` there is uncached |
| Negative caching shields SCM from repeated bad URLs         | Errors cached for `failureTtl` even after a fix                   |

---

## D10. Change detection: commit identity, then ETag

GitHub: one `commits?path=` call with `If-None-Match`; all hosts: `readTree` ETag.

| Pros                                          | Cons                                                           |
| --------------------------------------------- | -------------------------------------------------------------- |
| Avoids archive downloads on most cycles       | Commit check only on GitHub                                    |
| Uses rate-limit-friendly conditional requests | Path-scoped commits miss changes outside the folder (intended) |

---

## D11. Use Bruno's own parsers and converters

`@usebruno/filestore`, `@usebruno/converters`, `@usebruno/common`.

| Pros                                                         | Cons                                                |
| ------------------------------------------------------------ | --------------------------------------------------- |
| Identical parsing to the Bruno app; supports `.bru` and YAML | Version coupling to Bruno internals                 |
| OpenCollection output for free                               | Needs a local type shim (`usebrunoConverters.d.ts`) |
|                                                              | Heavy dependencies in the backend                   |

---

## D12. PR flow via REST with the user's SCM token

Backend commits one file and opens a PR/MR using the token from `scmAuthApi`, then registers the location before merge.

| Pros                                                    | Cons                                              |
| ------------------------------------------------------- | ------------------------------------------------- |
| User identity and repo permissions enforced by the host | Token transits the backend                        |
| No git clone; three small adapters                      | No `bruno.*` permission guards the route          |
| Auto-ingests on merge                                   | Location errors until merge; orphans if PR closed |
| Branch cleanup on failure                               | Cleanup is best-effort                            |

**Alternatives:** Backstage's catalog-import plugin (generic, no Bruno-specific UX); scaffolder action `publish:github:pull-request` (needs templates); Octokit/Gitbeaker SDKs (heavier, one per host).

---

## D13. Lazy tables, no migrations

Tables are created on first write; reads on a missing table return empty.

| Pros                                            | Cons                                                                            |
| ----------------------------------------------- | ------------------------------------------------------------------------------- |
| Zero footprint if runtime writes are never used | No versioned schema; future changes need manual handling                        |
| No migration directory to ship                  | DDL constraints can drift from code (e.g. `owner NOT NULL` vs nullable inserts) |
|                                                 | Case-insensitive lookups without a matching unique index                        |

**Alternative:** Knex migrations via `database.migrations` (standard, slightly more setup).

---

## D14. Permissions on the `catalog-entity` resource type

| Pros                                                 | Cons                                     |
| ---------------------------------------------------- | ---------------------------------------- |
| Policies reuse catalog rules (`isEntityOwner`, etc.) | Policies must still check `kind`         |
| Reads piggy-back on `catalog.entity.read`            | `create` is basic — can't scope by owner |

---

## D15. Docs as backend-rendered HTML in an iframe

Backend returns HTML that loads the OpenCollection renderer from `staging.cdn.usebruno.com`; frontend iframes it with cookie auth.

| Pros                                            | Cons                                                |
| ----------------------------------------------- | --------------------------------------------------- |
| Renderer isolated from the Backstage app bundle | Depends on an external **staging** CDN at runtime   |
| Works with any frontend version                 | Loosened CSP (`unsafe-eval`, any `https:` script)   |
| Read permission enforced on the HTML route      | Requires cookie auth; no offline/air-gapped support |

**Alternatives:** bundle the renderer as a React component in the plugin (bigger bundle, no CDN); TechDocs (wrong format).

---

## D16. Name collisions: case-insensitive, config wins

| Pros                                    | Cons                                                   |
| --------------------------------------- | ------------------------------------------------------ |
| Matches catalog's case-insensitive refs | UI users must rename if config later claims their name |
| Admin config can't be shadowed by UI    | Losing entries only show up in logs                    |

---

## D17. Read `allowRuntimeWrites` on every call

Commit `25494c0` moved all checks to read config directly.

| Pros                                | Cons                                   |
| ----------------------------------- | -------------------------------------- |
| Hot-reloadable; one source (config) | Checked in two layers (router + store) |
| Stores can't be misused             | Store no-ops silently when disabled    |

---

## D18. Manifest fills only empty metadata

| Pros                                           | Cons                                                      |
| ---------------------------------------------- | --------------------------------------------------------- |
| Authors can override title/description/version | Manifest updates don't propagate once a value is authored |
| Zero-config descriptors still look good        | Mixed provenance of fields is not visible                 |

---

## D19. New frontend system only

| Pros                                                        | Cons                                                           |
| ----------------------------------------------------------- | -------------------------------------------------------------- |
| Blueprints, config-driven enable/disable, lazy loading      | Legacy apps can't use the plugin                               |
| Entity icon links / cards slot into the default entity page | Some APIs used are `/alpha` (`EntityRelationCard`, blueprints) |
