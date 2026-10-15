# 11. Known issues & risks

[← Index](./README.md)

Found while reading the code for these docs (branch `reading-runtime-writes`, commit `25494c0`). Severity is a judgement call.

## Bugs

| #   | Severity | Where                                                                                        | Issue                                                                                                                                                                                                            |
| --- | -------- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B1  | High     | [`uiCollectionStore.ts`](../plugins/bruno-backend/src/store/uiCollectionStore.ts)            | `owner` column is `NOT NULL`, but `insert` writes `owner ?? null` and the API treats owner as optional. A `POST /collections` without `owner` fails with a DB error (500). The UI hides this by requiring owner. |
| B3  | Low      | [`ProbeVerdict.tsx`](../plugins/bruno/src/components/AddBrunoEntityPage/ProbeVerdict.tsx)    | Message says `opencollection.yaml`; the backend only looks for `opencollection.yml`.                                                                                                                             |
| B4  | Low      | [`RelatedApisCard.tsx`](../plugins/bruno/src/components/RelatedApisCard/RelatedApisCard.tsx) | Empty state reads "No Bruno collection documents this API yet" on a Bruno page; name column uses `defaultKind="bruno"` for API rows.                                                                             |
| B5  | Low      | [`router.ts`](../plugins/bruno-backend/src/router.ts) update route                           | `owner: null` is read as "unchanged" (`readOwnerRef(null) → undefined`), so an owner can't be cleared although the DTO allows `null`.                                                                            |

## Gaps

| #   | Area     | Gap                                                                                                                                                                                                                              |
| --- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| G1  | Frontend | `linkApis` / `unlinkApi` exist in `BrunoClient`, but no UI calls them.                                                                                                                                                           |
| G2  | Frontend | Edit/Delete icon links aren't gated by `allowRuntimeWrites` or `bruno.collection.update/delete`; users discover denial only after submitting.                                                                                    |
| G3  | Frontend | "Fetch in Bruno" icon link is filtered to `ui` entities only, while `BrunoCard` shows it for every collection.                                                                                                                   |
| G4  | Frontend | Deep link passes only the repo root (`repoRootFromCollectionUrl`), dropping the collection sub-path.                                                                                                                             |
| G5  | Backend  | `POST /collections/pull-requests` has no `bruno.*` permission check.                                                                                                                                                             |
| G6  | Backend  | `StoredCollectionReader` parses `GET /collections` without the shared type (TODO in code).                                                                                                                                       |
| G7  | Backend  | No migrations; no unique index on `lower(name)`, so concurrent inserts can create `Foo` and `foo` (provider then skips one).                                                                                                     |
| G8  | Docs     | [`bruno-common/README.md`](../plugins/bruno-common/README.md) permission table omits `bruno.collection.update` and wrongly lists `/collections/probe` as guarded. Backend README and `dev/index.ts` are still CLI template text. |
| G9  | Naming   | `brunoDashbaordRouteRef` typo; empty `bruno-common/src/types/routes.ts`.                                                                                                                                                         |

## Operational risks

| #   | Risk                                                        | Impact                                                                  | Mitigation idea                                                    |
| --- | ----------------------------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------ |
| R1  | Docs renderer loads from `staging.cdn.usebruno.com`         | Docs break if staging changes/goes down; blocked in air-gapped installs | Production CDN URL, configurable, or bundle the renderer           |
| R2  | Processor calls `GET /links` once per Bruno entity per pass | Load scales with catalog size × refresh rate                            | Bulk-read links per pass, or cache with short TTL                  |
| R3  | Events service in-process by default                        | In multi-replica setups, UI changes may wait up to 30 min               | Document an events bus (`plugin-events-backend`) requirement       |
| R4  | `spec.definition` stored on entities                        | Large entities slow catalog reads/search                                | Exclude from search collator; consider external storage            |
| R5  | Unknown SCM hosts fall back to GitHub                       | Confusing errors for Bitbucket Server / Gitea                           | Fail fast with "unsupported host"                                  |
| R6  | Location registered before PR merge                         | Catalog errors until merge; orphans for closed PRs                      | Register on merge via webhook, or document cleanup                 |
| R7  | Loose CSP on docs route                                     | Larger XSS surface on that route                                        | Pin script hosts to the CDN origin; drop `unsafe-eval` if possible |
