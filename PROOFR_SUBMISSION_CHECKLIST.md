# Proofr submission checklist

## Candidate workflow

- [x] Register and sign in with a candidate account.
- [x] Change a synthetic account's email and verify login using the new address.
- [x] Create and edit candidate profile details manually.
- [x] Upload a selectable-text PDF, review extracted suggestions, and save the profile.
- [x] Search startup records and filter by industry, location, and known stage.
- [x] View explainable rule-based match signals.
- [x] View available founder names, source links, and contact-status labels.
- [x] Generate, edit, copy, and save an email draft.
- [x] Update outreach status and a follow-up date.
- [x] Verify profile, draft, and outreach persistence after refresh.
- [x] Verify settings preference persistence in the browser.
- [x] Verify a second test account cannot read the first account's private records.
- [x] Export the startup list as CSV.
- [x] Check a 390px mobile viewport for horizontal overflow.

## Data and safety

- [x] Keep unknown company/founder details blank; show source and contact status.
- [x] Clearly mark sample test accounts as synthetic and use temporary test storage.
- [x] Restrict the test-email mailto URL to the account email in a unit test.
- [x] Do not send email to a real founder or modify a production account.
- [ ] Research founder public emails and document evidence. None are currently listed.
- [ ] Expand the database to 10-15 records after reliable, field-level sourcing.
- [ ] Recheck all company facts before real-world use; some non-contact fields need clearer citations.

## Validation evidence

- [x] `npm test` — 9 tests passed.
- [x] `npm run test:e2e` — complete local browser workflow passed; no browser console/page errors; no backend errors beyond startup.
- [x] `npm run lint` — passed.
- [x] `npm run build` — TypeScript and Vite production build passed.
- [x] `node --check server/index.js` — passed.
- [x] `npm audit` — 0 vulnerabilities reported.
- [x] `git diff --check` — passed.
- [x] Capture seven genuine local screenshots under `public/screenshots/`.
- [x] Read-only production health and startup-list checks after publishing confirm the updated dataset is live.
- [ ] Run the interactive workflow on production; no production account was created or modified.

## Remaining before real users

- Configure durable managed database storage and backups; free Render storage is ephemeral.
- Add email ownership verification and account recovery.
- Replace browser-local JWT storage and add production-grade audit, retention, and deletion controls.
- Recheck and cite material company facts individually; do not treat source links as proof of every field.
- Only enable email testing in a controlled environment and never send to founders for this assignment.
