# 8. Security

[← Index](./README.md)

## Trust boundaries

```mermaid
flowchart LR
  subgraph Browser
    FE[Frontend]
    IF["Docs iframe<br/>(sandboxed)"]
  end
  subgraph Backend
    R[bruno router]
    M[catalog module]
    PS[Permission service]
  end
  SCM[(SCM host)]
  CDN[(docs CDN)]
  FE -- "user token (fetchApi)" --> R
  IF -- "user cookie" --> R
  M -- "service token<br/>(getPluginRequestToken)" --> R
  R -- authorize --> PS
  R -- "integration creds (read)" --> SCM
  R -- "user OAuth token (PR)" --> SCM
  IF -. "script/css" .-> CDN
```

## Authentication policies

Set in [`plugin.ts`](../plugins/bruno-backend/src/plugin.ts):

| Path                       | Policy                                           |
| -------------------------- | ------------------------------------------------ |
| `/health`                  | `unauthenticated`                                |
| `/entities/:ns/:name/docs` | `user-cookie` (iframes can't send bearer tokens) |
| everything else            | default (bearer user or service token)           |

Routes further restrict principals with `httpAuth.credentials(req, { allow: [...] })` — see [HTTP API](./07-http-api.md).

## Permissions

Defined in [`permissions.ts`](../plugins/bruno-common/src/permissions.ts) and registered with `permissionsRegistry.addPermissions`.

| Permission                | Type     | Resource                          |
| ------------------------- | -------- | --------------------------------- |
| `bruno.collection.create` | basic    | —                                 |
| `bruno.collection.update` | resource | `catalog-entity` (the Bruno ref)  |
| `bruno.collection.delete` | resource | `catalog-entity`                  |
| `bruno.link.create`       | resource | `catalog-entity` (the collection) |
| `bruno.link.delete`       | resource | `catalog-entity`                  |

Resource permissions use the catalog's resource type, so policies can reuse catalog rules such as `isEntityOwner`. Reads follow `catalog.entity.read`: `GET /collections` filters rows per caller, and the docs route reads the entity with the caller's credentials.

```mermaid
flowchart LR
  r[request] --> c[credentials] --> a["permissions.authorize<br/>(resourceRef = bruno:default/name)"]
  a -- ALLOW --> ok[proceed]
  a -- "DENY or unmet condition" --> no[403]
```

## Tokens

| Token                   | Origin                       | Used for                            | Stored?                        |
| ----------------------- | ---------------------------- | ----------------------------------- | ------------------------------ |
| Backstage user token    | `fetchApi`                   | all user routes                     | no                             |
| Backstage service token | `auth.getPluginRequestToken` | module → `/collections`, `/links`   | no                             |
| Integration credentials | `integrations.*` config      | reading collections, default branch | config                         |
| User SCM OAuth token    | `scmAuthApi` (`repoWrite`)   | PR creation                         | **no** — used once and dropped |

## Docs page hardening

[`brunoApiDocs.ts`](../plugins/bruno-backend/src/utils/brunoApiDocs.ts):

- Removes `X-Frame-Options`; sets `frame-ancestors 'self' <app.baseUrl>`.
- CSP allows `https:` scripts plus `'unsafe-inline' 'unsafe-eval'` (needed by the docs bundle).
- Collection YAML is embedded with `JSON.stringify` and `</`, `<!--` escaped; titles are HTML-escaped.
- Frontend iframe uses `sandbox="allow-scripts allow-same-origin allow-popups"` and `CookieAuthRefreshProvider`.

## Pros / cons

| Choice                                  | Pros                                           | Cons                                                                            |
| --------------------------------------- | ---------------------------------------------- | ------------------------------------------------------------------------------- |
| Reuse `catalog-entity` resource type    | Policy authors use familiar catalog conditions | Bruno permissions only make sense on Bruno entities; policies must check kind   |
| `create` as basic permission            | Simple allow/deny                              | Can't scope creation by owner/namespace                                         |
| Cookie auth for docs                    | Works inside an iframe                         | Requires the cookie auth flow to be enabled in the app                          |
| Loose CSP for docs                      | Docs bundle works unmodified                   | `unsafe-eval` + any `https:` script widens XSS blast radius on that route       |
| Docs JS from `staging.cdn.usebruno.com` | No bundling of the docs renderer               | Third-party runtime dependency on a **staging** host; air-gapped installs break |
| User token for PRs                      | Least privilege; host enforces repo access     | Token passes through backend memory and logs if mishandled                      |
| No permission on PR route               | Usable by anyone with repo write               | Bypasses `bruno.collection.create`; admins can't disable it via policy          |
