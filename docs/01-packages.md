# 1. Packages & wiring

[← Index](./README.md)

## Package layout

```mermaid
flowchart TB
  common["bruno-common<br/><i>common-library</i><br/>types · permissions · constants · catalogInfo"]
  fe["bruno<br/><i>frontend-plugin</i><br/>new frontend system"]
  be["bruno-backend<br/><i>backend-plugin</i><br/>brunoPlugin + catalogModuleBruno"]
  app["packages/app"]
  backend["packages/backend"]

  fe --> common
  be --> common
  app --> fe
  backend --> be
```

| Package                                             | npm name                                   | Role                             | Key deps                                                                                    |
| --------------------------------------------------- | ------------------------------------------ | -------------------------------- | ------------------------------------------------------------------------------------------- |
| [`plugins/bruno-common`](../plugins/bruno-common)   | `@usebruno/backstage-plugin-bruno-common`  | Shared contract                  | `catalog-model`, `permission-common`, `yaml`                                                |
| [`plugins/bruno-backend`](../plugins/bruno-backend) | `@usebruno/backstage-plugin-bruno-backend` | REST API, stores, catalog module | `catalog-node`, `events-node`, `integration`, `@usebruno/filestore`, `@usebruno/converters` |
| [`plugins/bruno`](../plugins/bruno)                 | `@usebruno/backstage-plugin-bruno`         | UI extensions                    | `frontend-plugin-api`, `catalog-react`, `integration-react`, `permission-react`             |

All three declare `backstage.pluginId: bruno` and list each other in `pluginPackages`, so Backstage tooling treats them as one feature.

## What `bruno-common` holds

| File                                                           | Contents                                                                    |
| -------------------------------------------------------------- | --------------------------------------------------------------------------- |
| [`constants.ts`](../plugins/bruno-common/src/constants.ts)     | `BRUNO_API_VERSION`, annotation keys, `ALLOW_RUNTIME_WRITES`                |
| [`permissions.ts`](../plugins/bruno-common/src/permissions.ts) | 5 Bruno permissions + a mirror of `catalog.entity.read`                     |
| [`catalogInfo.ts`](../plugins/bruno-common/src/catalogInfo.ts) | `buildBrunoEntity`, `toCatalogInfoYaml` — used by the PR flow on both sides |
| [`types/`](../plugins/bruno-common/src/types)                  | `BrunoEntity`, `BrunoConfig`, request/response DTOs, `CollectionManifest`   |

## Backend wiring

The backend package exports **two** features that must both be installed:

```ts
backend.add(import('@usebruno/backstage-plugin-bruno-backend')); // brunoPlugin
backend.add(catalogModuleBruno); // catalog/bruno
```

```mermaid
flowchart LR
  subgraph brunoPlugin["brunoPlugin (pluginId: bruno)"]
    router[createRouter]
    uiStore[UiCollectionStore]
    linkStore[RuntimeLinkStore]
    probe1["ManifestProbe<br/>(with CacheService)"]
    prs[PullRequestService]
  end
  subgraph catalogModule["catalogModuleBruno (catalog/bruno)"]
    provider[BrunoCollectionEntityProvider]
    processor[BrunoKindProcessor]
    probe2["ManifestProbe<br/>(no CacheService)"]
    reader1[StoredCollectionReader]
    reader2[RuntimeLinkReader]
  end
  router --> uiStore & linkStore & probe1 & prs
  provider --> probe2 & reader1
  processor --> probe2 & reader2
  reader1 -- "HTTP GET /collections" --> router
  reader2 -- "HTTP GET /links" --> router
```

| Feature                                                        | Services used                                                                                                                                                             |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`brunoPlugin`](../plugins/bruno-backend/src/plugin.ts)        | `httpAuth`, `auth`, `permissions`, `permissionsRegistry`, `httpRouter`, `logger`, `rootConfig`, `database`, `urlReader`, `cache`, `catalogServiceRef`, `eventsServiceRef` |
| [`catalogModuleBruno`](../plugins/bruno-backend/src/module.ts) | `catalogProcessingExtensionPoint`, `logger`, `rootConfig`, `urlReader`, `scheduler`, `discovery`, `auth`, `eventsServiceRef`                                              |

The module never touches the plugin's database. It reads plugin state over HTTP using service tokens. See [Decision D3](./10-decisions.md#d3-catalog-module-reads-plugin-state-over-http).

## Frontend wiring

[`brunoPlugin`](../plugins/bruno/src/plugin.ts) (new frontend system) plus two modules from [`module.tsx`](../plugins/bruno/src/module.tsx):

| Export                  | Target plugin | Adds                                                     |
| ----------------------- | ------------- | -------------------------------------------------------- |
| `brunoPlugin` (default) | `bruno`       | pages, entity cards/content, icon links, `brunoApi`      |
| `brunoAppModule`        | `app`         | icon bundle `kind:bruno`                                 |
| `brunoCatalogModule`    | `catalog`     | overrides `entityPresentationApi` to show the Bruno icon |

The demo app auto-discovers the plugin (`app.packages: all`) and adds the two modules explicitly in [`App.tsx`](../packages/app/src/App.tsx).

## Pros / cons

| Pros                                                                                            | Cons                                                                               |
| ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Standard Backstage 3-package split; frontend and backend version together                       | Two backend features to install; forgetting the module silently disables ingestion |
| `bruno-common` keeps DTOs and permission names in lock-step                                     | Common package pulls `yaml` into the frontend bundle                               |
| Module/plugin split follows Backstage's rule that catalog extensions live in a `catalog` module | Plugin ↔ module talk over HTTP, adding latency and failure modes                   |
| Frontend uses the new frontend system and blueprints only                                       | No legacy (`createPlugin`) exports; older apps can't adopt it                      |
