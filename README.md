# FounderReach AI

FounderReach AI is a full-stack demo for discovering Indian technology startups, explaining candidate-to-company matches, preparing editable outreach drafts, and tracking outreach. The current build reads six sourced startup records and a separate directory of 12 publicly listed contacts. Matching and email templates use deterministic rules; the application does not send email or use a paid AI API.

**Live demo:** [founderreach-ai-nujx.onrender.com](https://founderreach-ai-nujx.onrender.com/) (Render's free service may take time to wake up.)

**GitHub:** [hemanthganiga/founderreach-ai](https://github.com/hemanthganiga/founderreach-ai)

## What works

- Account signup/login and account-scoped profile, draft, and outreach records.
- Manual candidate profiles plus in-browser PDF text extraction with reviewable suggestions.
- Startup search, source links, founder details where known, and honest contact/verification labels.
- Separate Email Discovery directory for source-linked founder and company department contacts, with type filters, copy/source actions, and safe draft routing.
- Contact records distinguish founder-direct, careers, partnership, recruitment, general, press, customer, and vendor addresses. Only founder-direct, careers, and partnership entries can generate a draft; drafts are never sent automatically.
- Explainable rule-based match scores, with skill, interest, and role overlap reasons.
- Search/filter by industry, known location, and known funding stage.
- Professional, warm, and concise editable email drafts using only supplied candidate fields and sourced company facts.
- Saved companies, draft editing, status tracking, analytics, and CSV export.
- Per-record follow-up dates saved with outreach status.
- Test-email handoff opens the user's mail application addressed only to the account email. The user must review and send it; the server does not send mail.

PDFs are parsed in the browser and are not uploaded to the API. Scanned/image-only PDFs need OCR and are not supported. Extraction is heuristic: review and edit suggestions before saving.

## Data quality and contact classifications

[`STARTUPS.csv`](./STARTUPS.csv) contains six startup records, not the target 10–15. [`FOUNDER_CONTACTS.csv`](./FOUNDER_CONTACTS.csv) separately contains 12 public contact entries: one founder-direct address and 11 company department addresses. All are marked publicly listed, but all 12 mailboxes remain unverified and no domain/MX checks were performed. Some supplied source URLs need human reinspection because the exact address was not visible in extracted page text. Three startup records do not yet have a source-confirmed founder name. Do not treat the dataset as comprehensive, mailbox-verified, or continuously updated.

The 11 department contacts are categorized as five careers listings, one partnership contact, one recruitment-reporting contact, one general contact, one press contact, one customer contact, and one vendor contact. Atlan's `careers@atlan.com` is shown as recruitment guidance—not an application inbox—and its card links to [Atlan careers](https://atlan.com/careers/). Pixxel's two careers aliases have separate source links. See the [methodology](./METHODOLOGY.md) and [contact data](./FOUNDER_CONTACTS.csv) for row-level attribution.

See [`METHODOLOGY.md`](./METHODOLOGY.md) for sources, contact evidence, ranking, cost assumptions, and limitations.

## Browser-verified screenshots

Captured from the built local application using a disposable synthetic candidate account. The “founder profile” image is the source-linked founder section on a startup card; there is no separate founder profile route.

| Dashboard | Startup discovery |
| --- | --- |
| ![Dashboard](./public/screenshots/dashboard.png) | ![Startup discovery](./public/screenshots/startup-discovery.png) |

| Match results | Founder details and sources |
| --- | --- |
| ![Match results](./public/screenshots/match-results.png) | ![Founder details](./public/screenshots/founder-profile-card.png) |

| Email editor | Outreach tracker |
| --- | --- |
| ![Email editor](./public/screenshots/email-editor.png) | ![Outreach tracker](./public/screenshots/outreach-tracker.png) |

![Responsive mobile analytics view](./public/screenshots/mobile-analytics.png)

![Public email discovery directory](./public/screenshots/email-discovery.png)

## Stack

- React, TypeScript, Vite, and Lucide React
- Express 5 API
- JSON file persistence for the prototype
- PDF.js for in-browser PDF text extraction
- bcryptjs and signed JWTs for account authentication

## Installation and local development

Requires a current Node.js LTS release and npm. Clone the repository and install dependencies:

```sh
git clone https://github.com/hemanthganiga/founderreach-ai.git
cd founderreach-ai
npm install
```

Create a local `.env` from `.env.example`.

PowerShell:

```powershell
Copy-Item .env.example .env
```

macOS/Linux:

```sh
cp .env.example .env
```

Set a long, random `JWT_SECRET` before using accounts. Never commit `.env`. The example values are for local development; see the environment variable table below. No machine-specific paths are required.

In separate terminals:

```sh
npm run dev:server
npm run dev
```

Open `http://localhost:5173`.

### Environment variables

| Variable | Purpose | Local example |
| --- | --- | --- |
| `NODE_ENV` | Runtime environment | `development` |
| `PORT` | Express API port | `4174` |
| `JWT_SECRET` | Signs authentication tokens; replace the placeholder with a long random secret | Set privately in `.env` |
| `CORS_ORIGIN` | Allowed development frontend origin | `http://localhost:5173` |
| `FOUNDERREACH_DATA_DIR` | Writable directory for the JSON database | `./data` |

During local development Vite proxies `/api` to the Express API. The default JSON directory is the Git-ignored `data` folder.

## Architecture

The React/TypeScript single-page app calls the Express API. The API reads public startup and contact records from `STARTUPS.csv` and `FOUNDER_CONTACTS.csv`; authenticated profile, draft, and outreach records are stored in a JSON file under `FOUNDERREACH_DATA_DIR`. PDF.js extracts selectable text in the browser, so resume files are not uploaded to the API. The Render deployment serves the built app and API from one service.

## Validate

```sh
npm test
npm run lint
npm run build
```

For the full local browser workflow and screenshots, install Chromium once and run:

```sh
npx playwright install chromium
npm run build
npm run test:e2e
```

The browser test creates disposable accounts and temporary JSON data, then removes the temporary database. Screenshots are saved in `public/screenshots/`.

## API and storage

See [`API.md`](./API.md) for endpoints and [`DATABASE.md`](./DATABASE.md) for the JSON and CSV structures. Public contacts are read from `FOUNDER_CONTACTS.csv`; private user records are stored in `founderreach.json` under `FOUNDERREACH_DATA_DIR`, or in `data/` by default. This is demo-grade synchronous file storage, not a concurrent production database. A persistent mounted disk can be selected with `FOUNDERREACH_DATA_DIR`, but the current Render free service has ephemeral storage; records can be lost on restart or redeploy.

## Security and privacy limits

Passwords are hashed and private API records are scoped to the authenticated user. Authentication attempts are rate-limited in process. However, this prototype does not verify account-email ownership, stores JWTs in browser local storage, has no durable encrypted database or recovery flow, and does not provide production-grade auditing or retention controls. Use synthetic data only until those limitations are addressed and persistent storage is configured. Never commit `.env` or `data/founderreach.json`.

## Deployment

The Render Blueprint is in [`render.yaml`](./render.yaml). Connect the repository in Render and deploy the Blueprint; it builds with `npm install --include=dev && npm run build` and starts with `npm start`. Render generates `JWT_SECRET`; the SPA uses same-origin `/api` requests, so no production API URL or CORS origin is required. The free service has ephemeral storage and is for demonstration only. For a paid Render service with a persistent disk, mount the disk (for example at `/var/data`) and set `FOUNDERREACH_DATA_DIR=/var/data`; JSON storage still is not safe for multi-instance production use. Do not use the free deployment to store real personal information.

The current Render deployment was checked read-only after the contact directory was published: the landing page responded, and `GET /api/contacts` returned 12 records (one founder-direct, 11 company departments). No production account was created or changed during that check.

The automated browser workflow is run locally with disposable accounts and synthetic data. A complete registration-to-outreach workflow has not been tested against the live production account; the production checks above were read-only.
