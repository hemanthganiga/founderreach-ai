# FounderReach AI methodology

## 1. Approach

FounderReach AI is a research and drafting workspace for candidates exploring Indian technology companies. The intended flow is candidate profile entry or PDF text extraction, startup discovery, explainable matching, source review, editable email drafting, and outreach tracking. The app does not send emails. Users must review candidate details, company facts, and every draft before taking action.

The project owner supplied the existing application, product requirements, deployment target, and researched public contact records. The project is not solely AI-created: GitHub Copilot and ChatGPT were used as development assistance for code review, implementation, debugging, test ideas, and documentation. The owner remains responsible for product decisions and final verification.

The current application uses deterministic rules rather than a generative AI service. Resume text extraction and candidate suggestions run in the browser; selectable PDF text is required, and suggestions must be reviewed before saving.

## 2. Data sourcing

The current startup dataset contains six records, each with a source URL:

- Skyroot Aerospace: `https://www.skyroot.in/about`
- Qure.ai: `https://www.qure.ai/about-us`
- Atlan: `https://atlan.com/about/`
- Pixxel: `https://www.pixxel.space/about-us`
- Sarvam AI: `https://www.sarvam.ai/`
- Agnikul Cosmos: `https://agnikul.in/`

The existing records were retained to cover several technology areas relevant to the assignment: aerospace and launch systems, satellite imagery, health technology, enterprise/data AI, and Indian-language AI. This is a category-based selection rationale, not a claim that every company is early-stage or currently hiring. The dataset does not meet the requested 10–15 company target.

Founder names, roles, profile links, and company facts are included only when present in the curated records and supported by a source. Unknown values remain blank. This is a manually maintained CSV dataset, not an automated startup discovery crawler. Facts can change and should be checked against the linked source before use.

## 3. Email-finding method

`FOUNDER_CONTACTS.csv` contains 12 public contact listings across the six companies: one founder-direct contact and 11 company-department contacts. The contact data was supplied with source URLs and descriptions; the application does not discover addresses, guess email patterns, scrape profiles, or bypass access controls.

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

Only Pawan Kumar Chandana's Skyroot address is classified as `founder_direct`. Department contacts are not presented as founder emails. Atlan's `careers@atlan.com` record is recruitment-fraud reporting guidance, not a confirmed application inbox; the interface links applicants to Atlan's careers page. Pixxel's two public aliases remain separately sourced records.

All 12 records are marked `publicly_listed`, `syntax_checked`, `domain_status=not_checked`, and `mailbox_unverified`. Syntax status means only that the address matches a basic format check. No MX lookup, SMTP test, or mailbox verification was performed. Public listing is not proof of deliverability. The exact address was not independently visible in extracted page text for every supplied source, including the IN-SPACe PDF and some Sarvam references; those sources need human reinspection before practical use.

For future additions, manually inspect the official company page or another reliable public professional source, record the source and check date, and keep publication, syntax, domain/MX, and mailbox states separate. An MX record would show that a domain has mail routing; it would not prove a specific mailbox exists.

## 4. Matching and personalisation

The score compares candidate-listed skills, interests, and preferred roles with startup industry and description text using case-insensitive overlap. Explanations identify which signal types overlap. A zero score means no included text overlap was found, not that the candidate is unsuitable.

This is a transparent heuristic, not a learned model. It does not rank individual founders or score on location, education, or experience. Location and known funding-stage filters narrow the startup list but do not change scores. There are no verified role requirements in the dataset, so the app does not label unmatched profile skills as deficiencies.

Professional, warm, and concise templates use supplied candidate fields and known company information. They do not claim a relationship, achievement, vacancy, or founder activity absent from the data. Drafts are available only for founder-direct, careers, and partnership contacts. Recruitment, press, general, customer, and vendor addresses cannot be selected for a draft. The user must review every draft.

## 5. Tools and AI used

The product itself does not call an AI model or paid data provider. GitHub Copilot and ChatGPT were used as development assistants, not as the sole creators of the application or as sources of verified contact facts. The owner supplied the existing project and made product and data decisions.

Development and delivery tools include Git/GitHub, Node.js/npm, the local test and build tooling, and Render hosting. The application uses PDF.js for in-browser extraction; it does not use OCR.

## 6. Tech stack and architecture

The frontend is a React and TypeScript single-page application built with Vite. It calls an Express 5 API. Public startup and contact data are loaded from `STARTUPS.csv` and `FOUNDER_CONTACTS.csv`. The API stores users, candidate profiles, drafts, and outreach records in a JSON file under `FOUNDERREACH_DATA_DIR` (the default local location is the ignored `data` directory).

PDF.js extracts selectable text in the browser; resume files are not uploaded to the API. Passwords are bcrypt-hashed, private routes require a signed token, and records are scoped to the authenticated user. Authentication throttling is in process and does not coordinate across instances.

## 7. Costs

No paid AI, email verification, or startup-data API was used. Current external API/provider spend is INR 0. For 1,000 records, software/provider spend can remain INR 0 if sourcing and review are done manually, but researcher time is not free and is not estimated here. No per-address verification price or delivery rate is claimed. The deployed demonstration uses Render's free service; plan pricing and persistent database costs are not estimated.

## 8. Limitations and trade-offs

- The dataset has six companies rather than 10–15, and three records do not have a source-confirmed founder name.
- There is one public founder-direct contact and 11 company-department contacts. All 12 mailboxes are unverified, and domain/MX status is not checked.
- Some supplied contact sources need human reinspection because the address was not visible in extracted page text.
- Resume extraction is heuristic, handles selectable PDF text only, and does not support scanned PDFs or OCR.
- Matching is keyword overlap, not an AI model or a validated assessment of candidate fit.
- JSON persistence is synchronous, does not support safe concurrent writes, has no migrations or backups, and Render's free filesystem is ephemeral.
- Email ownership is not verified; tokens are stored in browser local storage. The prototype lacks production-grade recovery, encrypted durable storage, comprehensive auditing, and retention controls. Use synthetic data only.
- The full interactive workflow has automated local browser coverage, but has not been tested end-to-end on the live production account. Production checks have been read-only.
- Follow-up dates are account-scoped, but the app does not send reminders. Settings are local browser preferences.

## 9. Beyond the product

FounderReach AI is intended to help a candidate organize research and prepare thoughtful outreach, not to automate bulk contact. Before contacting anyone, a person should re-open the source, confirm the role and address are appropriate, review the draft, and follow the recipient's published contact preferences. The app does not send messages automatically.

Before using real personal data or relying on this for a real job search, the next steps are to expand and recheck the sourced startup set, manually validate contact evidence, add account-email verification and recovery, replace JSON persistence with a managed database and retention controls, and run a complete production workflow with an isolated test account.
