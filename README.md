# FounderReach AI

FounderReach AI is a responsive startup discovery and personalised outreach workspace for Indian startups. It is an original interview assignment prototype: no external AI API or real email sending is required.

## Features

- Candidate profile and resume-upload interface
- Six-record, clearly labelled demo startup dataset
- Industry search and filters
- Deterministic, explainable startup match scores
- Saved-startup workflow
- Rule-based personalised email draft generator
- Editable email preview and copy/save actions
- Outreach status tracker
- Analytics and outreach funnel
- CSV export and import-ready data format
- Express API with local JSON persistence

## Tech stack

- React 19
- TypeScript
- Vite
- Lucide React
- Express 5
- Node JSON file storage
- Zod and bcrypt/jsonwebtoken dependencies available for a future secure backend

## Architecture

The React SPA is responsible for dashboard interactions and local demo persistence. The Express API provides startup filtering and server-side profile/draft persistence. A production relational database is described in `DATABASE.md`.

## Screenshots

Add screenshots of the dashboard, discovery, email editor and outreach screens before submission.

## Installation

```powershell
cd "D:\full stack web site\founderreach-ai"
npm install
```

## Environment setup

Copy `.env.example` to `.env` and update values if needed:

```text
PORT=4174
JWT_SECRET=replace-with-a-long-random-secret
CORS_ORIGIN=http://localhost:5173
```

Do not commit `.env`.

## Running the frontend

```powershell
npm run dev
```

Open `http://localhost:5173`.

## Running the backend

```powershell
npm run dev:server
```

The API runs on `http://localhost:4174`. See `API.md`.

## Building

```powershell
npm run build
npm start
```

After building, `npm start` serves the frontend from `dist` and exposes the API.

## Database setup

The starter backend creates `data/founderreach.json` automatically. The file is ignored by Git. `DATABASE.md` contains the planned relational schema.

## Testing

```powershell
npm run build
npm run lint
```

Build and lint results should be recorded in the final submission report. Manually verify profile editing, startup search, saving, email generation, status updates and responsive views.

## Data and safety

Six real company names are included as a small public-source demo dataset. Startup records are labelled as demo data, and no public emails or verification results are invented. The app never sends real outreach. For test sending, only a separately configured service and a confirmed user-owned test address may be used.

## Deployment

This project includes a Render Blueprint in `render.yaml`. To deploy:

1. Push this project to a GitHub repository.
2. Sign in to Render and choose **New → Blueprint**.
3. Connect the repository and deploy the `render.yaml` service.
4. Render generates `JWT_SECRET` automatically; never replace it with a public value.
5. Open the Render URL and create a user account.

The frontend and API are served from one Node service, so no separate frontend URL or CORS setting is needed. The free service uses an ephemeral filesystem: account and draft records may be lost when the service restarts or redeploys. This is a demo deployment, not suitable for storing real personal data. Add a persistent, access-controlled database before using it with real users. Passwords are hashed, and profile/draft API routes require a signed login token.
