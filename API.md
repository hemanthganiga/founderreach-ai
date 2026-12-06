# FounderReach API

Local base URL: `http://localhost:4174`. All private routes require `Authorization: Bearer <token>`. Errors return JSON such as `{ "error": "..." }`. Write requests require a JSON object body; malformed JSON and missing/non-object bodies return `400`. Request bodies are JSON.

## Public routes

### `GET /api/health`

Returns `{ "status": "ok", "dataSource": "STARTUPS.csv", "startupCount": 6 }`.

### `GET /api/startups`

Optional query parameters:

- `search`: case-insensitive search across company, industry, location, description, and founder names.
- `industry`: case-insensitive industry substring.

Returns `{ "items": Startup[], "count": number }`. Each startup includes company source, founder source, contact status, email verification status, and last-checked date fields. Unknown values may be empty.

### `GET /api/contacts`

Public, read-only endpoint backed by `FOUNDER_CONTACTS.csv`. Optional query parameters:

- `contactType`: `founder_direct`, `careers`, `partnership`, `recruitment_contact`, `general`, `press`, `customer`, or `vendor`.
- `founderDirect`: `true` or `false`.
- `search`: case-insensitive search across company, contact name, email, and contact type.

Returns `{ "items": PublicContact[], "count": number }`. Each item includes its company, contact classification, source URL and description, discovery/check dates, publication status, syntax/domain/mailbox status, founder-direct flag, and notes. Public listing does not mean mailbox-verified. The endpoint does not expose private account data.

`founderDirect` is a boolean, while `contactType` contains the exact classification above. Current public contact statuses are `publicly_listed`, `syntax_checked`, `not_checked` for domain/MX, and `mailbox_unverified`; a syntax check only validates format. The API does not perform email delivery or mailbox verification.

### `POST /api/auth/register`

Body: `{ "name": string, "email": string, "password": string }`. Password must be at least 8 characters. Returns `201` with `{ "token": string, "user": { "id", "name", "email" } }`.

### `POST /api/auth/login`

Body: `{ "email": string, "password": string }`. Returns `{ "token": string, "user": ... }`.

### `PATCH /api/auth/email` (authenticated)

Body: `{ "email": string }`. Updates the account email immediately and returns a replacement session/token. The prototype does not verify ownership of the new address.

## Private routes

### `GET /api/profiles`

Returns `{ "profile": CandidateProfile | null }` for the authenticated account.

### `POST /api/profiles`

Creates or replaces the account's profile. Fields: `name` (required), `contactEmail`, `phone`, `education`, `college`, `graduationYear`, `experience`, `previousCompanies`, `jobTitles`, `skills`, `projects`, `interests`, `preferredRoles`, `locations`, and optional `provenance`. Text values are bounded; list fields must be arrays of strings. Returns the saved profile.

### `GET /api/drafts`

Returns `{ "items": Draft[] }` for the authenticated account.

### `POST /api/drafts`

Body: `{ "startupId": string, "content": string, "contactId"?: string }`. Saves/replaces a draft for the account and startup; `contactId` keeps drafts for different contacts separate. When supplied, the contact must belong to that startup and be classified as founder-direct, careers, or partnership. Recruitment guidance, press, general, customer, and vendor contacts are not draftable. The server does not send email.

### `GET /api/outreach`

Returns `{ "items": OutreachRecord[] }` for the authenticated account, joined with the corresponding startup.

### `PUT /api/outreach/:startupId`

Body: `{ "status": string, "nextFollowUpAt"?: "YYYY-MM-DD" | "" | null }`. Accepted statuses: `Recommended`, `Saved`, `Draft`, `Test sent`, `Contacted`, `Follow-up due`, `Replied`, `Rejected`, `Archived`. A status-only update preserves an existing follow-up date; an empty or null date clears it.

### `DELETE /api/outreach/:startupId`

Removes that account's outreach record for the startup. Returns `204`.

## Persistence

Private data is stored in `founderreach.json` under `FOUNDERREACH_DATA_DIR`; by default it is `data/founderreach.json`, ignored by Git. Set `FOUNDERREACH_DATA_DIR` to a persistent mounted disk path if the hosting plan provides one. The JSON implementation is still prototype-only and does not support safe concurrent writes. Render's free filesystem is not durable. See [`DATABASE.md`](./DATABASE.md).
