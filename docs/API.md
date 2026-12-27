# API reference

JSON over HTTP. Sessions use a cookie. Send `X-Time-Zone` (such as `Asia/Kolkata`) so that days match the user's calendar. Errors look like `{ "error": "message", "fields": { "email": "message" } }`, where `fields` is optional.

| Method and path | Purpose |
| --- | --- |
| `GET /api/health` | Health check (public) |
| `GET /api/catalog` | Topics, roles and categories (public) |
| `POST /api/auth/register` | `name, email, password, college, roleId, targetDate, weeklyHours` |
| `POST /api/auth/login` | `email, password` |
| `POST /api/auth/sample` | Create a disposable account with sample data |
| `POST /api/auth/logout` | End the session |
| `GET`, `PATCH`, `DELETE /api/me` | Read, change or delete the account |
| `POST /api/me/password` | `currentPassword, newPassword`; ends other sessions |
| `GET /api/me/export` | All of the user's data |
| `GET /api/dashboard` | Everything the dashboard shows |
| `GET /api/skills`, `GET /api/skills/:topicId` | Mastery overview, or one topic with history |
| `GET /api/analytics` | Weekly time, accuracy, outcomes, readiness history |
| `GET`, `POST /api/assessments` | List, or start with `topicIds, length` (5 to 30) |
| `GET /api/assessments/:id` | Current question, or the result once finished |
| `POST /api/assessments/:id/answers` | `position, option` (0 to 3, or null for "I don't know") |
| `POST /api/assessments/:id/finish` | End early |
| `GET`, `POST /api/roadmap` | Read or rebuild |
| `PATCH /api/roadmap/tasks/:id` | `done` |
| `GET`, `POST /api/practice`, `DELETE /api/practice/:id` | Practice log |
| `GET`, `POST /api/applications`, `PATCH`, `DELETE /api/applications/:id` | Applications |

Statuses: 401 not signed in, 403 other origin, 404 not found or not yours, 409 assessment already in progress, 422 invalid fields, 429 too many attempts.
