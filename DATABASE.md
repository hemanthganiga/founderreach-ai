# Data storage

## Current implementation

`STARTUPS.csv` is the canonical startup dataset. It includes a company source URL, optional founder-specific source, contact availability, verification status, and last-checked date. Blank values mean the fact is not available in the current record; they are not inferred.

`FOUNDER_CONTACTS.csv` is a separate, public-contact dataset. It currently has 12 company contacts: one founder-direct listing and 11 company department contacts. The department categories include careers, partnership, recruitment guidance, general, press, customer, and vendor. Department addresses are never represented as personal founder emails. Atlan's `careers@atlan.com` listing is explicitly identified as a recruitment-fraud reporting address; the UI directs applicants to Atlan's careers page instead.

The current contact-type counts are: `founder_direct` 1, `careers` 5, `partnership` 1, `recruitment_contact` 1, `general` 1, `press` 1, `customer` 1, and `vendor` 1. Only the first three types are eligible for email-draft routes. The separate `founder_direct` boolean must agree with `contact_type`; it is true only for the founder entry.

Each contact row stores a unique `contact_id`, a `company_id` that must exist in `STARTUPS.csv`, the address and classification, source URL and description, discovery and last-checked dates, publication/syntax/domain/mailbox statuses, founder-direct flag, and notes. The API validates required fields, supported statuses, HTTP(S) source links, dates, email syntax, contact/company consistency, and duplicate contact IDs or case-insensitive emails within a company. The two Pixxel addresses remain separate records because they are distinct listed aliases with distinct source URLs.

All 12 rows are marked `publicly_listed`; all have `mailbox_unverified` and `domain_status=not_checked`. The format check is recorded as `syntax_checked`; it is not a DNS/MX or mailbox existence check. No address is marked mailbox-verified. Contact source links are displayed for users to inspect.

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
    { "id": "…", "userId": "…", "startupId": "…", "contactId": "…", "content": "…", "status": "Draft", "updatedAt": "…" }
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
PublicContact(id, startupId, contactName, email, contactType, sourceUrl,
              sourceDescription, discoveryDate, lastCheckedDate,
              publicationStatus, syntaxStatus, domainStatus, mailboxStatus,
              founderDirect, notes)
MatchResult(id, userId, startupId, score, reasonsJson, createdAt)
EmailDraft(id, userId, startupId, contactId, content, status, updatedAt)
OutreachRecord(id, userId, startupId, status, updatedAt)
```

The relational model is a proposal, not the current implementation. `FOUNDER_CONTACTS.csv` is the current public contact collection; it is not private account data. No mailbox is marked as verified.
