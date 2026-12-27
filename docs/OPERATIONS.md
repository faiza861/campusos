# CampusOS operations notes

## CSRF Origin check (`middleware.ts`)

Every state-changing API request (`POST`/`PUT`/`PATCH`/`DELETE` under
`/api/`) passes through `middleware.ts`, which rejects:

1. **Cross-origin requests** — if an `Origin` header is present, its host
   must match the request `host` header **or** the first value of
   `x-forwarded-host` (the public host a proxy such as Vercel forwards).
   Otherwise the request is refused with `403`.
2. **Oversized bodies** — `content-length` over 1 MB is refused with `413`.
3. **Non-JSON bodies** — a body whose content type is not
   `application/json` is refused with `415` (the logout form is exempt).

Requests with no `Origin` header (curl, server-to-server, tests) are not
affected by check 1. The session cookie is also `SameSite=Lax`; this
middleware is defence in depth, not the only CSRF control.

### Emergency switch: `CSRF_ORIGIN_CHECK`

- Default (unset, or any value other than `off`): Origin check **on**.
- `CSRF_ORIGIN_CHECK=off`: disables **only** the Origin comparison.
  The 1 MB size limit and the JSON content-type check still run.

> **Warning:** if the host headers reaching the app are wrong (for
> example a proxy rewrites `host` and does not send a correct
> `x-forwarded-host`), the Origin check will refuse **every**
> state-changing request — on Vercel that means **all logins break**
> (login is a `POST`), along with every form submission, while pages
> still load normally. If that happens after a deployment or proxy
> change, first check the forwarded host configuration; as a temporary
> measure set `CSRF_ORIGIN_CHECK=off` in the host environment and
> redeploy, then fix the host headers and remove the switch. Do not
> leave it off permanently: it removes one CSRF defence layer.

## Known low-severity item: existence oracle (accepted, not fixed)

Some id-based handlers look the entity up before the role/ownership
check, so a signed-in user can distinguish "id does not exist" (`404`)
from "id exists but belongs to someone else" (`403`). This lets an
authenticated user infer that an application/document id exists, but
no content, owner, or status is disclosed. Reviewed in Stage B
(`docs/permissions-expert.md`) and deliberately left as is
(low severity, accepted 2026-12-27). If it is ever revisited, the fix
is to return `404` for both cases in the id handlers.
