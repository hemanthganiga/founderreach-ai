# FounderReach API

Base URL: `http://localhost:4174`

## Health

`GET /api/health`

Returns service status and confirms that the demo data source is local.

## Startups

`GET /api/startups?industry=Fintech&search=razorpay`

- `industry` optional case-insensitive filter
- `search` optional text filter
- Response: `{ items: Startup[], count: number }`

## Candidate profile

`POST /api/profiles`

```json
{
  "name": "Aarav Sharma",
  "email": "aarav@example.com",
  "skills": ["Python", "Machine Learning"]
}
```

Validation:
- `name` is required
- `email`, when supplied, must match a basic email pattern
- `skills`, when supplied, must be an array

## Email draft

`POST /api/drafts`

```json
{
  "startupId": 1,
  "content": "Draft email content"
}
```

Both fields are required. The server never sends email.
