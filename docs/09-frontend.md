# 9. Frontend

[← Index](./README.md)

Built entirely on the **new frontend system** (`createFrontendPlugin`, blueprints). Every component is lazy-loaded via `loader: () => import(...)`.

## Extensions

Defined in [`extensions/index.tsx`](../plugins/bruno/src/extensions/index.tsx).

| Extension                       | Blueprint                 | Shown on                                 | Component                                                                                                     |
| ------------------------------- | ------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `collections`                   | `EntityCardBlueprint`     | `API` entities                           | [`BrunoCard`](../plugins/bruno/src/components/BrunoCard/BrunoCard.tsx) — `hasPart` Bruno entities             |
| `bruno-collection-related-apis` | `EntityCardBlueprint`     | `Bruno` entities                         | [`RelatedApisCard`](../plugins/bruno/src/components/RelatedApisCard/RelatedApisCard.tsx) — `partOf` APIs      |
| `collection-docs`               | `EntityContentBlueprint`  | `Bruno` entities, tab `/collection-docs` | [`CollectionDocs`](../plugins/bruno/src/components/CollectionDocs/CollectionDocs.tsx)                         |
| `fetch-in-bruno`                | `EntityIconLinkBlueprint` | `ui` Bruno entities                      | opens `fetch.usebruno.com?url=<repo root>`                                                                    |
| `edit-ui-collection`            | `EntityIconLinkBlueprint` | `ui` Bruno entities                      | [`EditCollectionDialog`](../plugins/bruno/src/components/EditCollectionDialog/EditCollectionDialog.tsx)       |
| `delete-ui-collection`          | `EntityIconLinkBlueprint` | `ui` Bruno entities                      | [`DeleteCollectionDialog`](../plugins/bruno/src/components/DeleteCollectionDialog/DeleteCollectionDialog.tsx) |
| `bruno-dashboard-page`          | `PageBlueprint`           | `/bruno`                                 | [`BrunoDashboardPage`](../plugins/bruno/src/components/BrunoDashboardPage/BrunoDashboardPage.tsx)             |
| `add-bruno-entity-page`         | `PageBlueprint`           | `/bruno/add`                             | [`AddBrunoEntityPage`](../plugins/bruno/src/components/AddBrunoEntityPage/AddBrunoEntityPage.tsx)             |
| `bruno`                         | `ApiBlueprint`            | —                                        | `BrunoClient` (`brunoApiRef`)                                                                                 |

## Component map

```mermaid
flowchart TB
  subgraph Pages
    D["/bruno<br/>Dashboard<br/>(CatalogTable, kind=bruno)"]
    A["/bruno/add<br/>Add wizard"]
  end
  subgraph EntityPage["Entity pages"]
    API[API page] --> BC[BrunoCard] --> CA["CollectionActions<br/>Fetch · Docs"]
    BR[Bruno page] --> RA[RelatedApisCard]
    BR --> CD[CollectionDocs tab] --> IF[iframe → /docs]
    BR --> IL["Icon links<br/>Fetch · Edit · Delete"]
  end
  D -- "Add Bruno Collection" --> A
  IL -- dialogs --> client[BrunoClient]
  A --> client
  CD --> client
```

## Add-collection wizard

```mermaid
stateDiagram-v2
  [*] --> URL: 1. Enter URL
  URL --> URL: Analyze (probe)
  URL --> Describe: found
  Describe --> Register: name, title, owner*, partOf
  Describe --> Create: if flow choice hidden
  Register --> Create: pick flow
  Create --> Review: PR opened / entity created
  Review --> URL: Start over
```

- **Step 1** — [`CollectionUrlInput`](../plugins/bruno/src/components/AddBrunoEntityPage/CollectionUrlInput.tsx): client-side URL check (`validateScmRepoUrl`), then `POST /collections/probe`. Stale responses are dropped via a request counter in [`useCollectionProbe`](../plugins/bruno/src/hooks/useCollectionProbe.ts).
- **Step 2** — [`CollectionRefFields`](../plugins/bruno/src/components/CollectionRefFields/CollectionRefFields.tsx): name/title pre-filled from the manifest; `CatalogAutocomplete` with server-side search (300 ms debounce, 50 results) for APIs and owners. Owner is required in the UI.
- **Step 3** (only if `allowRuntimeWrites` **and** `bruno.collection.create` allowed) — [`IngestionFlowPicker`](../plugins/bruno/src/components/AddBrunoEntityPage/IngestionFlowPicker.tsx): PR (recommended) vs direct.
- **Step 4** — [`CreatePullRequestFlow`](../plugins/bruno/src/components/AddBrunoEntityPage/CreatePullRequestFlow.tsx) or [`CreateRuntimeEntityFlow`](../plugins/bruno/src/components/AddBrunoEntityPage/CreateRuntimeEntityFlow.tsx). Both offer **Download** of the generated `catalog-info.yaml`.
- **Review** — [`CreationReview`](../plugins/bruno/src/components/AddBrunoEntityPage/CreationReview.tsx): PR link + location status, or entity link.

## Docs tab

```mermaid
sequenceDiagram
  participant T as CollectionDocs
  participant B as Backend /docs
  participant CDN
  T->>T: spec.definition present?
  alt missing
    T-->>T: EmptyState (pending / failed)
  else
    T->>T: CookieAuthRefreshProvider(bruno)
    T->>B: iframe src ?theme=light|dark
    B-->>T: HTML + embedded YAML
    T->>CDN: api-docs.js / .css
  end
```

Frame height follows the window; theme follows the MUI palette.

## Catalog integration

- [`module.tsx`](../plugins/bruno/src/module.tsx): `kind:bruno` icon and an `entityPresentationApi` override so Bruno entities show the Bruno logo everywhere.
- Dashboard reuses `EntityListProvider`, `CatalogTable`, owner/tag/user pickers — it is a filtered catalog view, not a custom list.

## Pros / cons

| Choice                                                          | Pros                                                           | Cons                                                                            |
| --------------------------------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| New frontend system only                                        | Declarative, config-overridable extensions; lazy loading       | Not usable in legacy apps                                                       |
| Reuse catalog components (`CatalogTable`, `EntityRelationCard`) | Consistent look; filtering/sorting for free                    | Limited customisation of columns/empty states                                   |
| Wizard probes before submit                                     | Users learn early that a URL is wrong                          | Extra round-trip and SCM read per Analyze                                       |
| Server-side autocomplete search                                 | Scales to large catalogs                                       | One query per keystroke (debounced)                                             |
| Flow picker hidden unless allowed                               | Users never see options they can't use                         | Permission is checked in the UI only for create; edit/delete icons aren't gated |
| Docs in a sandboxed iframe from the backend                     | Isolates the third-party renderer from the app                 | Needs cookie auth, loosened CSP; no deep-linking inside docs                    |
| Deep link via `fetch.usebruno.com`                              | Opens the collection in Bruno without custom protocol handling | Sends only the repo root, losing the collection sub-path; external dependency   |
