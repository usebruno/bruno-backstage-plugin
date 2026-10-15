# 6. Pull request flow

[← Index](./README.md)

The recommended way to register a collection: open a PR/MR that adds a `catalog-info.yaml` **inside the collection folder**, then register that file as a catalog location so it ingests on merge.

## Sequence

```mermaid
sequenceDiagram
  actor U as User
  participant FE as Frontend
  participant SA as scmAuthApi
  participant R as Router
  participant S as SCM host
  participant C as Catalog
  U->>FE: Create pull request
  FE->>SA: getCredentials(repoUrl, repoWrite)
  SA-->>FE: user OAuth token
  FE->>R: POST /collections/pull-requests {token, name, ...}
  R->>R: validate, buildBrunoEntity, schema check
  R->>C: name free? partOf APIs exist?
  R->>S: default branch, head SHA
  R->>S: file exists? branch exists?
  R->>S: commit file to new branch
  R->>S: open PR/MR
  alt PR refused
    R->>S: delete branch (best effort)
  end
  R->>C: addLocation(url of file on default branch)
  R-->>FE: {link, number, location, locationRegistered}
```

Code: [`pullRequest/index.ts`](../plugins/bruno-backend/src/pullRequest/index.ts) and host adapters [`github.ts`](../plugins/bruno-backend/src/pullRequest/github.ts), [`gitlab.ts`](../plugins/bruno-backend/src/pullRequest/gitlab.ts), [`bitbucketCloud.ts`](../plugins/bruno-backend/src/pullRequest/bitbucketCloud.ts).

## The generated descriptor

```yaml
apiVersion: usebruno.com/v1alpha1
kind: Bruno
metadata:
  name: orders
  title: Orders
spec:
  type: collection
  owner: group:default/team
  partOf: [api:default/orders]
```

No `spec.url`: the processor resolves `./` against the descriptor's location, so the collection **is** the folder the file sits in.

## Host adapters

`PullRequestHost` hides each host's API:

| Step    | GitHub                            | GitLab                                          | Bitbucket Cloud                              |
| ------- | --------------------------------- | ----------------------------------------------- | -------------------------------------------- |
| Commit  | Git Data API: tree → commit → ref | `POST /repository/commits` (one call)           | `POST /src` multipart                        |
| Open    | `POST /pulls`                     | `POST /merge_requests` (`remove_source_branch`) | `POST /pullrequests` (`close_source_branch`) |
| Cleanup | `DELETE /git/refs/heads/…`        | `DELETE /repository/branches/…`                 | `DELETE /refs/branches/…`                    |

- Branch name: `bruno/add-<slug>-<8 hex>`.
- HTTP errors map to Backstage errors in [`scmRequest.ts`](../plugins/bruno-backend/src/pullRequest/scmRequest.ts) (`401→Authentication`, `403→NotAllowed`, `409/422→Conflict`, `429→ServiceUnavailable`). Timeout 60 s.
- Validation: filename `^[A-Za-z0-9][A-Za-z0-9._-]*\.ya?ml$`, PR title ≤255, body ≤64 KiB.

## Location registration

`catalog.addLocation({type:'url', target})` runs **before** the PR merges. Until then the catalog reports a missing-file error for that location, then ingests automatically once merged. `409 Conflict` is treated as success. On failure the UI tells the user to register the path manually.

## Pros / cons

| Pros                                                                                                              | Cons                                                                                        |
| ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Git stays the source of truth; change is reviewed                                                                 | Collection isn't visible until someone merges                                               |
| Uses the **user's** SCM identity (`scmAuthApi`) — commits are attributable, repo permissions enforced by the host | User token transits the backend; requires an SCM auth provider with `repoWrite` scope       |
| Works with `allowRuntimeWrites: false`                                                                            | No Bruno permission check on this route; relies on SCM rights + catalog location permission |
| Location registered up front → zero follow-up work                                                                | Location errors until merge; abandoned PRs leave orphan locations                           |
| Pure REST, no git clone                                                                                           | Three adapter implementations; Bitbucket Server unsupported                                 |
| Atomic-ish: branch deleted if PR creation fails                                                                   | Cleanup is best effort; a failed delete leaves a stray branch                               |
| "Download" fallback lets users commit by hand                                                                     | —                                                                                           |
