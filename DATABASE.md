# Data storage

## Current implementation

`STARTUPS.csv` is the canonical startup dataset. It includes a company source URL, optional founder-specific source, contact availability, verification status, and last-checked date. Blank values mean the fact is not available in the current record; they are not inferred.

The Express API stores account data in `founderreach.json` in the directory set by `FOUNDERREACH_DATA_DIR`. If unset, it uses the ignored local file `data/founderreach.json`:

```json
{
  "users": [
    { "id": "…", "name": "…", "email": "…", "passwordHash": "…", "createdAt": "…" }
  ],
  "profiles": [
    { "id": "…", "userId": "…", "name": "…", "skills": [], "provenance": {}, "updatedAt": "…" }
  ],
  "drafts": [
    { "id": "…", "userId": "…", "startupId": "…", "content": "…", "status": "Draft", "updatedAt": "…" }
  ],
  "outreach": [
    { "id": "…", "userId": "…", "startupId": "…", "status": "Saved", "nextFollowUpAt": "YYYY-MM-DD", "updatedAt": "…" }
  ]
}
```

Passwords are stored as bcrypt hashes. Profile, draft, and outreach operations filter by the authenticated user ID. Do not commit this file or use it for production data.

## Limitations

JSON file storage is synchronous, does not support safe concurrent writes across instances, and has no migrations or backups. Render's free filesystem is ephemeral, so data may disappear after restart or redeployment. Use a persistent database before storing real personal information.

## Production relational model (proposal)

```text
User(id, name, email, passwordHash, createdAt)
CandidateProfile(id, userId, fullName, phone, education, college,
                 graduationYear, experience, provenanceJson, updatedAt)
ProfileListItem(id, profileId, category, value)
Startup(id, name, website, industry, headquarters, foundedYear, stage,
        description, sourceUrl, lastCheckedAt, isDemo)
Founder(id, startupId, name, role, profileUrl, sourceUrl, lastCheckedAt)
FounderContact(id, founderId, email, status, verificationLevel,
               sourceUrl, checkedAt)
MatchResult(id, userId, startupId, score, reasonsJson, createdAt)
EmailDraft(id, userId, startupId, content, status, updatedAt)
OutreachRecord(id, userId, startupId, status, updatedAt)
```

The relational model is a proposal, not the current implementation. No founder email in the current CSV is marked as verified.
