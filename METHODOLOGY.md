# FounderReach AI methodology

## Product workflow

Candidates can enter a profile manually or select a PDF resume. PDF.js extracts selectable text in the browser; conservative rules suggest fields such as name, email, phone, education, skills, projects, and explicitly labelled roles or employers. Suggestions are marked as resume-derived and require review. The parser does not perform OCR or infer missing experience.

The application loads its startup records from [`STARTUPS.csv`](./STARTUPS.csv) and separately loads contact records from [`FOUNDER_CONTACTS.csv`](./FOUNDER_CONTACTS.csv). It ranks startups with explainable rules, displays sourced contact information and evidence status, and generates an editable draft only for eligible contact types. Drafts are templates populated only with the candidate's saved fields and known company information. There is no generative AI API. Email is never sent by the application. The test-email action opens the candidate's mail application addressed only to their account email, which is not independently verified by this prototype.

## Startup and founder sourcing

The current dataset is intentionally small: six company records with source URLs. The checked URLs are official company pages:

- Skyroot Aerospace: `https://www.skyroot.in/about`
- Qure.ai: `https://www.qure.ai/about-us`
- Atlan: `https://atlan.com/about/`
- Pixxel: `https://www.pixxel.space/about-us`
- Sarvam AI: `https://www.sarvam.ai/`
- Agnikul Cosmos: `https://agnikul.in/`

Each row has a last-checked date. Founder names and individual profiles are included only where a source was available; unknowns remain blank. Company and founder facts can change and should be rechecked before reuse. This is a manually curated dataset, not a discovery crawler, and it does not yet meet the desired 10–15 record target.

## Contact discovery and verification

The current contact file contains 12 public contact entries across the six startups: one founder-direct address for Pawan Kumar Chandana at Skyroot Aerospace, and 11 company department addresses. The founder address is labeled `founder_direct`; careers, partnership, recruitment guidance, general, press, customer, and vendor addresses remain separate company contacts. The UI clearly distinguishes those two categories and permits draft generation only for founder-direct, careers, and partnership records. The Atlan recruitment-reporting address is not treated as an application inbox; the interface links to Atlan's careers page. Pixxel's two separately sourced aliases are retained as separate records.

The current contact-type inventory and email-draft eligibility are:

| Contact type | Records | Draft routing |
| --- | ---: | --- |
| `founder_direct` | 1 | Founder outreach |
| `careers` | 5 | Job-application draft |
| `partnership` | 1 | Partnership draft |
| `recruitment_contact` | 1 | No draft |
| `general` | 1 | No draft |
| `press` | 1 | No draft |
| `customer` | 1 | No draft |
| `vendor` | 1 | No draft |

The addresses and sources were supplied for this project and are recorded with their source URL, description, and check date. The exact address was not independently visible in extracted page text for every supplied source (including the IN-SPACe PDF and some Sarvam references); those citations should be inspected by a human before practical use. A source attribution is not proof that the mailbox is active or that the page still lists the address.

All 12 records are marked `publicly_listed`, `syntax_checked`, `domain_status=not_checked`, and `mailbox_unverified`. The syntax status means only that the address matches a basic email-format pattern. No MX lookup or SMTP/mailbox verification was performed, and no contact is marked mailbox-verified. The application does not guess email patterns, scrape profiles, bypass access controls, or send messages. Duplicate emails for the same company are rejected case-insensitively.

Future manual research should use official company contact pages and reliable public professional sources, record a source URL and date for every claim, and keep publication, syntax, domain/MX, and mailbox states separate. An MX record only establishes that a domain accepts mail routing; it does not prove a specific mailbox exists.

## Matching and email personalization

The match score compares candidate-listed skills, interests, and preferred roles to the startup's industry and description using case-insensitive text overlap. It is a transparent heuristic, not a learned model, and does not yet rank individual founders or use location, education, or experience as match signals. Match explanations show each overlapping signal type; a zero score means no included text overlap was found, not that the candidate is unsuitable. Location and known funding-stage filters narrow the sourced startup list but do not change match scores. There are no verified role requirements in the current dataset, so the app does not label unmatched profile skills as deficiencies.

Professional, warm, and concise templates use available candidate and company fields. They do not claim a relationship, achievement, vacancy, or founder activity that is absent from the data. The user must review every draft.

## Technology and cost

The project uses React, TypeScript, Vite, Express, PDF.js, and local CSV/JSON storage. No paid API key or external AI service is required. Current external service spend is INR 0. For 1,000 records, software/provider spend can remain INR 0 with manual sourcing and review, but researcher time is not free and is not estimated here. No paid email verifier was used, so no per-address verification price or delivery rate is claimed.

## Architecture and security

The SPA calls an Express API. The API reads startup records from CSV and stores account, profile, draft, and outreach data in a local JSON file. Passwords are bcrypt-hashed, private routes require a signed token, and records are filtered by user ID. Authentication throttling is in process and does not coordinate across multiple server instances.

The JSON store is not suitable for concurrent or durable production use. Render's free filesystem is ephemeral. `FOUNDERREACH_DATA_DIR` can point to a persistent mounted disk on a plan that supports one, but that does not make JSON safe for concurrent production use. Account emails are changed immediately without ownership confirmation, tokens are stored in local storage, and the prototype lacks production database encryption, email recovery, comprehensive audit logs, and a retention/deletion policy. Follow-up dates are account-scoped; the notification menu reports due dates but does not send push notifications or email. Settings toggles are local browser preferences. Do not enter real or sensitive personal data. No email is sent to a founder.

## Limitations and next steps

1. Expand to 10–15 carefully checked startups with an explicit source for each material fact.
2. Expand the public contact directory through manual, source-backed research without guessing addresses or claiming mailbox verification.
3. Improve resume parsing for varied PDF layouts and add OCR only with clear privacy and consent handling.
4. Add email ownership verification and secure recovery.
5. Replace JSON persistence with a managed database, migrations, backups, access controls, and a deletion policy.
6. Migrate to a managed, backed-up database. The automated browser workflow currently covers the product's local demo path but is not run as part of Render deployment.
