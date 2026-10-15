# Bruno for Backstage — Architecture

Bruno for Backstage brings [Bruno](https://usebruno.com) API collections into the Backstage software catalog. It adds a `Bruno` entity kind, links collections to `API` entities, renders collection docs, and lets users register collections from the UI.

## Documents

| #   | Document                                           | What it covers                                               |
| --- | -------------------------------------------------- | ------------------------------------------------------------ |
| 1   | [Packages & wiring](./01-packages.md)              | The three packages, how they plug into Backstage             |
| 2   | [Entity model](./02-entity-model.md)               | `Bruno` kind, schema, annotations, origins, relations        |
| 3   | [Ingestion](./03-ingestion.md)                     | The four ways a collection reaches the catalog               |
| 4   | [Reading collections](./04-reading-collections.md) | Manifest probe, SCM providers, caching, OpenCollection build |
| 5   | [Runtime writes](./05-runtime-writes.md)           | UI collections, runtime links, stores, events                |
| 6   | [Pull request flow](./06-pull-request-flow.md)     | Opening a `catalog-info.yaml` PR/MR from Backstage           |
| 7   | [HTTP API](./07-http-api.md)                       | Every backend route                                          |
| 8   | [Security](./08-security.md)                       | Auth policies, permissions, tokens, docs CSP                 |
| 9   | [Frontend](./09-frontend.md)                       | Extensions, pages, add-collection wizard, docs iframe        |
| 10  | [Decisions (pros & cons)](./10-decisions.md)       | Every major design decision and its trade-offs               |
| 11  | [Known issues & risks](./11-known-issues.md)       | Gaps found while writing these docs                          |

## System context

```mermaid
flowchart LR
  user([User])
  subgraph Browser
    fe["@usebruno/backstage-plugin-bruno<br/>(frontend plugin)"]
  end
  subgraph Backstage backend
    bp["bruno backend plugin<br/>/api/bruno"]
    cm["catalog module: bruno<br/>(provider + processor)"]
    cat[(Catalog)]
    db[(bruno plugin DB)]
    ev{{Events service}}
  end
  scm[(GitHub / GitLab /<br/>Bitbucket Cloud)]
  cdn[(Bruno docs CDN)]
  bruno[Bruno app via<br/>fetch.usebruno.com]

  user --> fe
  fe -- REST --> bp
  fe -- catalog API --> cat
  bp --> db
  bp -- publish bruno.collections --> ev
  ev -- subscribe --> cm
  cm -- GET /collections, /links --> bp
  cm -- entities + relations --> cat
  cm -- UrlReader / REST --> scm
  bp -- probe / PR --> scm
  fe -- iframe docs --> bp
  bp -. HTML loads JS .-> cdn
  fe -. deep link .-> bruno
```

## At a glance

- **Packages:** `bruno` (frontend), `bruno-backend` (backend plugin + catalog module), `bruno-common` (shared types, permissions, constants).
- **Plugin id:** `bruno` everywhere. Catalog module is `catalog/bruno`.
- **Entity:** `apiVersion: usebruno.com/v1alpha1`, `kind: Bruno`, `spec.type: collection`.
- **Sources of truth:** git (`catalog-info.yaml`), `app-config.yaml` (`bruno.collections`), or the plugin DB (UI-created, gated by `bruno.allowRuntimeWrites`).
- **SCM:** GitHub (incl. GHE), GitLab (incl. self-hosted), Bitbucket Cloud. Bitbucket Server is not supported.
- **Formats:** `bruno.json` + `.bru` files, or `opencollection.yml` + `.yml` files.

## Configuration

```yaml
bruno:
  allowRuntimeWrites: true # visible to the frontend; default false
  cacheTtlSeconds: 1800 # manifest cache TTL (router probe)
  failureTtlSeconds: 60 # negative-cache TTL
  collections: # static collections
    - type: url
      name: orders
      title: Orders API
      url: https://github.com/org/repo/tree/main/collections/orders
      owner: group:default/team
      partOf: [api:default/orders]
```

Schema: [`BrunoConfig`](../plugins/bruno-common/src/types/brunoConfig.ts), surfaced via each plugin's `config.d.ts`.
