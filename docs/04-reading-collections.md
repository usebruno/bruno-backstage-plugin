# 4. Reading collections

[← Index](./README.md)

The [`ManifestProbe`](../plugins/bruno-backend/src/manifest/manifestProbe.ts) is the only component that reads collections from SCM. It exposes three calls:

| Method                      | Used by                                            | Reads                        | Output                             |
| --------------------------- | -------------------------------------------------- | ---------------------------- | ---------------------------------- |
| `normalize(url)`            | router, provider, processor                        | nothing                      | canonical URL                      |
| `probe(url)`                | router (`/collections/probe`, `POST /collections`) | 1–2 root files via `readUrl` | `CollectionManifest \| null`       |
| `readCollection(url, prev)` | processor                                          | whole tree via `readTree`    | `CachedCollection` with definition |

## SCM provider abstraction

```mermaid
classDiagram
  class ScmProvider {
    +type +label
    normalizeUrl(url)
    parseRepoUrl(url)
    composeCollectionUrl()
    composeFileUrl(url, ref, path)
    repoRootFromUrl(url)
    resolveDefaultBranch(url)
    treeExists(url, ref)
    checkTreeIdentity?(url, cached)
  }
  ScmProvider <|.. GitHub
  ScmProvider <|.. GitLab
  ScmProvider <|.. BitbucketCloud
```

Files: [`scm/`](../plugins/bruno-backend/src/scm). Provider selection in [`scm/index.ts`](../plugins/bruno-backend/src/scm/index.ts): integration type for the URL → host-name inference (`github.com`, `gitlab.*`, …) → **fallback GitHub**.

|                     | GitHub                                          | GitLab                       | Bitbucket Cloud                  |
| ------------------- | ----------------------------------------------- | ---------------------------- | -------------------------------- |
| URL shape           | `/o/r/tree/<ref>/<path>`                        | `/g/…/p/-/tree/<ref>/<path>` | `/w/r/src/<ref>/<path>`          |
| Nested groups       | —                                               | yes                          | —                                |
| Default branch      | REST `repos/{o}/{r}`                            | REST `projects/{id}`         | `getBitbucketCloudDefaultBranch` |
| `checkTreeIdentity` | yes (commits API + ETag)                        | no                           | no                               |
| Auth                | `DefaultGithubCredentialsProvider` (PAT or App) | integration token            | integration creds                |

Refs containing `/` are rejected (`assertSingleSegmentRef`) because the path grammar can't separate ref from subpath.

## `probe()` — cheap existence check

```mermaid
flowchart LR
  a[normalize] --> b{inFlight?}
  b -- yes --> share[return same promise]
  b -- no --> c{cache entry}
  c -- error --> throw
  c -- fresh --> hit[return]
  c -- stale/miss --> id[checkTreeIdentity]
  id -- unchanged --> refresh[bump fetchedAt]
  id -- changed/unknown --> r["readUrl opencollection.yml<br/>then bruno.json"]
  r -- found --> store[cache found, 24h]
  r -- none --> te{treeExists?}
  te -- yes --> absent[cache absent]
  te -- no --> nf[NotFoundError]
  r -- error w/ cache --> stale[serve stale,<br/>retry after failureTtl]
  r -- error w/o cache --> neg[cache error, failureTtl]
```

- Cache: Backstage `CacheService` (router instance only). Entries stored for 24 h; freshness decided by `cacheTtlSeconds` (default 1800) and `failureTtlSeconds` (default 60).
- Default branch cached per repo root for `cacheTtlSeconds`.
- `inFlight` map de-duplicates concurrent probes of the same URL.
- `opencollection.yml` wins over `bruno.json` when both exist.

## `readCollection()` — full read for the processor

```mermaid
sequenceDiagram
  participant P as Processor
  participant M as Probe
  participant S as SCM
  P->>M: readCollection(url, cached)
  M->>S: checkTreeIdentity (GitHub only)
  alt commit unchanged
    M-->>P: cached snapshot
  else
    M->>S: readTree(url, etag)
    alt 304 NotModified
      M-->>P: cached snapshot
    else
      S-->>M: archive
      M->>M: selectCollectionFiles → detectManifest → buildDefinition
      M-->>P: new snapshot
    end
  end
```

### Change detection

Two layers, both skipped on first read:

1. **Tree identity** (GitHub): `GET /repos/{o}/{r}/commits?sha=<ref>&path=<subpath>&per_page=1` with `If-None-Match`. Same ETag or same head SHA ⇒ unchanged. Costs one cheap API call.
2. **ETag on `readTree`**: UrlReader returns `NotModifiedError` when the archive is unchanged.

### File selection

[`treeFilter.ts`](../plugins/bruno-backend/src/scm/treeFilter.ts) keeps only `.bru`, `.yml`, `.yaml`, `bruno.json`, and `README.md` files, so large repos don't load binaries into memory.

## OpenCollection definition

[`definitionBuilder.ts`](../plugins/bruno-backend/src/manifest/definitionBuilder.ts) rebuilds the Bruno in-memory collection and converts it:

```mermaid
flowchart LR
  tree["Map path→content"] --> cfg["bruno.json / opencollection.yml<br/>+ collection.bru"]
  tree --> trav["traverse folders<br/>(skip .git, node_modules, root environments/)"]
  tree --> env["environments/*.bru|yml"]
  cfg & trav & env --> col[collection object]
  col --> conv["@usebruno/converters<br/>brunoToOpenCollection"]
  conv --> yaml["js-yaml dump<br/>+ extensions.bruno.exportedUsing"]
  yaml --> out["spec.definition + requestCount"]
```

- Parsing uses `@usebruno/filestore` (`parseRequest`, `parseFolder`, `parseCollection`, `parseEnvironment`) — the same parsers as the Bruno app.
- Ordering uses `sortByNameThenSequence` from `@usebruno/common`.
- Invalid request/folder files are skipped with a warning; any other failure yields `definitionOmitted: 'error'`.

## Metadata extraction

From the root manifest ([`manifest/utils.ts`](../plugins/bruno-backend/src/manifest/utils.ts)): `name` (kebab-cased), `title` (≤255), `version`, `description` (first non-empty line, ≤1000). Used to pre-fill the add wizard and fill empty entity metadata.

## Pros / cons

| Choice                                      | Pros                                                                   | Cons                                                                           |
| ------------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Use Backstage `UrlReader` + `integrations`  | No new credentials; respects existing integration config, proxies, GHE | Limited to hosts UrlReader supports; `readTree` downloads an archive           |
| Own `ScmProvider` layer on top              | Uniform URL parsing, default-branch, existence checks across hosts     | Duplicates some logic Backstage already has; three implementations to maintain |
| Fallback to GitHub for unknown hosts        | Works for GHE without host labels                                      | Confusing errors for unsupported hosts (e.g. Bitbucket Server)                 |
| Two-step read (cheap probe vs full read)    | Fast UX in the wizard; heavy work only in the processor                | Two code paths with different caches                                           |
| Commit-based identity (GitHub)              | Avoids archive download most cycles                                    | GitLab/Bitbucket always fall back to ETag only                                 |
| Filter files before reading                 | Bounded memory                                                         | A collection using other extensions would lose files                           |
| Convert with Bruno's own libraries          | Same semantics as the Bruno app                                        | Tight coupling to `@usebruno/*` versions; need local `.d.ts` shim              |
| Router uses `CacheService`, module does not | Wizard probes are cheap; processor relies on its per-entity cache      | Two cache strategies; probe cache is unused by the module                      |
