# Database schema

The prototype stores records in `data/founderreach.json` behind the Express API. The proposed production schema is:

```text
User
  id, name, email, passwordHash, createdAt

CandidateProfile
  id, userId, fullName, phone, college, graduationYear, resumePath,
  preferredRole, preferredLocation, workPreference

Skill
  id, profileId, name

Project
  id, profileId, name, description, githubUrl

Startup
  id, name, website, industry, headquarters, foundedYear, stage,
  careersUrl, linkedinUrl, sourceUrl, lastVerifiedAt, demoData

Founder
  id, startupId, name, designation, linkedinUrl, professionalBackground

FounderContact
  id, founderId, email, verificationStatus, sourceUrl

MatchResult
  id, profileId, startupId, score, reasonsJson

EmailDraft
  id, profileId, startupId, subject, content, tone, status, updatedAt

OutreachRecord
  id, profileId, startupId, founderContactId, status,
  nextFollowUpAt, notes
```

No email in the current dataset is claimed verified.
