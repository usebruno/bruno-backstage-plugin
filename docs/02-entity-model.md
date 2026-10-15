# 2. Entity model

[← Index](./README.md)

## The `Bruno` kind

```yaml
apiVersion: usebruno.com/v1alpha1
kind: Bruno
metadata:
  name: orders-collection
  title: Orders API # optional; filled from the manifest if missing
  description: ... # optional; filled from the manifest if missing
  version: 1.2.0 # optional; filled from the manifest if missing
spec:
  type: collection # required
  owner: group:default/team # optional
  url: https://github.com/org/repo/tree/main/collections/orders # optional*
  partOf: [api:default/orders] # optional
  definition: '<OpenCollection YAML>' # written by the processor
  requestCount: 42 # written by the processor
```

\* `spec.url` is required for `file` locations. For `url` locations it defaults to the folder holding the descriptor.

Schema: [`BrunoEntitySchema.ts`](../plugins/bruno-backend/src/processor/BrunoEntitySchema.ts) (JSON Schema draft-07, validated with `entityKindSchemaValidator`).

## Field ownership

| Field                                      | Authored by       | Overwritten by processor?         |
| ------------------------------------------ | ----------------- | --------------------------------- |
| `metadata.name`                            | author / provider | no                                |
| `metadata.title`, `description`, `version` | author            | only filled when empty (`keep()`) |
| `spec.owner`, `spec.partOf`, `spec.url`    | author / provider | no                                |
| `spec.definition`, `spec.requestCount`     | processor         | **yes**, always                   |

## Annotations

| Annotation                         | Set by               | Meaning                                           |
| ---------------------------------- | -------------------- | ------------------------------------------------- |
| `usebruno.com/origin`              | provider / processor | `descriptor` · `file` · `config` · `ui`           |
| `usebruno.com/runtime-part-of`     | processor            | Comma-joined API refs from the runtime link table |
| `usebruno.com/definition-omitted`  | processor            | `error` when OpenCollection generation failed     |
| `backstage.io/source-location`     | provider / processor | `url:<collection url>/`                           |
| `backstage.io/managed-by-location` | provider             | `url:<collection url>`                            |
| `backstage.io/edit-url`            | provider             | `''` for `ui` origin (hides the edit link)        |

## Origins

```mermaid
flowchart LR
  d["catalog-info.yaml<br/>(url location)"] -->|descriptor| E((Bruno entity))
  f["catalog-info.yaml<br/>(file location)"] -->|file| E
  c["app-config<br/>bruno.collections"] -->|config| E
  u["Bruno UI<br/>(plugin DB)"] -->|ui| E
```

`deriveOrigin()` trusts an existing `usebruno.com/origin` annotation, otherwise uses `file` for file locations and `descriptor` for everything else. The frontend only shows Edit / Delete / Fetch icon links for `ui` entities.

## Relations

Emitted in `postProcessEntity` of [`BrunoKindProcessor`](../plugins/bruno-backend/src/processor/BrunoKindProcessor.ts):

```mermaid
flowchart LR
  B[Bruno: orders-collection]
  G[Group: team]
  A[API: orders]
  B -- ownedBy --> G
  G -- ownerOf --> B
  B -- partOf --> A
  A -- hasPart --> B
```

- `spec.owner` → default kind `Group`, default namespace = entity's.
- `spec.partOf` ∪ `runtime-part-of` → default kind `API`. Duplicates are merged by a `Set`.
- Unparseable refs are logged and skipped, not fatal.

## Pros / cons

| Decision                                      | Pros                                                                   | Cons                                                                                    |
| --------------------------------------------- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| New kind `Bruno` (not `Component`/`Resource`) | Own schema, icon, cards, filters; clear semantics                      | Needs `catalog.rules` allow-list entry and `ownedKinds` tweak; unknown to other plugins |
| `v1alpha1`                                    | Signals instability; room to change                                    | Consumers may hesitate to depend on it                                                  |
| Reuse `partOf`/`hasPart`                      | Built-in catalog cards (`EntityRelationCard`) and graph work unchanged | `partOf` normally means system membership; overloading may confuse                      |
| Store generated docs in `spec.definition`     | Docs served from the catalog; no extra store; survives SCM outages     | Inflates entity size, catalog DB rows, search index and every entity fetch              |
| Runtime links as an annotation                | Lets the processor stay stateless per run; visible in the entity       | Annotation values are strings → comma-joined; limited size; derived data in metadata    |
| Fill-if-empty metadata                        | Authors can override manifest values                                   | Manifest renames don't propagate once a title is authored                               |
