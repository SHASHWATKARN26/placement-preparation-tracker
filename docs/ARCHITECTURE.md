# Architecture and design decisions

```
browser ── pages/*.js ── api.js ──HTTP/JSON──► app.js ── routes ── services ── db (SQLite)
                                                                      └────── engine (pure functions)
```

Dependencies point one way. Routes validate and delegate, services own SQL and rules, and the engine knows nothing about either.

## Decisions

**No third-party packages.** Node includes an HTTP server, SQLite, scrypt and a test runner. That leaves nothing to audit or upgrade, at the cost of about 100 lines for routing and validation. A larger team would sensibly pick Express or Fastify.

**SQLite.** One user writes a few rows at a time, so a file database is enough and needs no setup. SQL stays inside the services, which limits what a move to PostgreSQL would touch.

**The server owns the assessment.** The browser receives one question at a time, without the answer. Order, timing and scoring are decided on the server. Each answer names its question position, so a double click cannot answer the next question. A unique index allows one active assessment per user.

**The clock is injected.** Services receive `clock.now()`. Tests use this to skip time, and the sample account uses it to replay ten weeks through the real services, so sample numbers come from the same code as real ones.

**Days belong to the user.** The browser sends its time zone, and streaks and weekly totals use that calendar.

**Escaping is the default.** The `html` template tag escapes every value unless it is markup made by the same tag.

## Security

| Risk | Measure |
| --- | --- |
| Stolen database | Passwords use scrypt with a salt; only hashes of session tokens are stored |
| Script injection | Escaped templates, a content security policy without inline script, http(s)-only links |
| Cross-site requests | `SameSite=Strict`, `HttpOnly` cookies and an origin check |
| Password guessing | Rate limit per address; unknown emails take as long as wrong passwords |
| Reading others' data | Every query filters by the signed-in user; covered by tests |
| SQL injection | Bound parameters; column names come only from fixed lists |

Before a public launch, add HTTPS with `NODE_ENV=production`, email verification, password reset and backups.

## Interface

The design borrows from the OMR answer sheet that every candidate knows. What the form prints is rose and what the student fills in is ink blue. Ten bubbles mean ten steps of mastery everywhere. Charts are plain SVG with tooltips, and time-series charts also have a table view.
