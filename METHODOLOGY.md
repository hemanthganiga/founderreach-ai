# 1. Approach

FounderReach AI solves the problem of discovering relevant Indian startups and preparing careful, personalised outreach. The application combines a transparent demo startup dataset, explainable rule-based matching, a candidate profile, a draft-only email workspace and an outreach tracker.

# 2. Data sourcing

The included `STARTUPS.csv` contains six clearly marked demo records: Sarvam AI, Razorpay, Groww, Swiggy, Fractal and Zerodha. The records use public company websites and public LinkedIn company pages as source URLs. No public business email is included, and no email verification status is claimed. The project does not claim to have scraped, crawled or independently verified every hiring detail. The user can export the CSV and replace or extend it with their own sourced records.

# 3. Email-finding method

The recommended manual method is to: (1) check an official company website and press or careers page, (2) use only publicly listed business contact information, (3) inspect public founder profiles, (4) research domain-based patterns, and (5) confirm domain/MX records where appropriate. An MX result does not prove that a mailbox exists. Reputable paid verification services may offer delivery-risk estimates, but no paid service was used here. Estimated free research cost is approximately INR 0; paid verification estimates commonly range from USD 0.01 to USD 0.10 per address, subject to provider pricing. Actual development or verification spend is INR 0.

# 4. Matching and personalisation

Matching is deterministic and explainable. The current UI shows source-data match scores between 79 and 96. These scores are based on weighted product factors such as technical skill overlap, industry relevance, location preference and role suitability. The implementation should be interpreted as a demonstration of ranking logic, not a machine-learning model. Email text is assembled only from fields present in the candidate and startup records. It never invents achievements, relationships or founder activity.

# 5. Tools and AI used

The user interface uses React 19, TypeScript and Vite. Icons come from Lucide React and charts use lightweight CSS visualisations. PDF tooling dependencies are present for future resume parsing. There is no external AI API and no API key requirement. Personalisation currently uses transparent templates and structured rule-based matching rather than a generative model.

# 6. Tech stack and architecture

The frontend is a responsive single-page application with account-namespaced localStorage for demo preferences and draft state. An Express server provides a health endpoint, startup filtering, password-hashed account registration, signed-token authentication and JSON-backed profile/draft storage. The Render Blueprint serves the built frontend and API from one Node service and generates a JWT secret during deployment. Its free filesystem is ephemeral, so the prototype is unsuitable for durable or real personal data until migrated to a persistent, access-controlled database. The documented data model would include Users, CandidateProfiles, Skills, Projects, Startups, Founders, FounderContacts, Matches, EmailDrafts and OutreachRecords.

# 7. Costs

Development cost for this prototype: INR 0 in paid tools and subscriptions. Hosting cost: INR 0 when run locally or deployed to a free static/frontend service. External AI cost: INR 0 because no paid model is used. Estimated cost per 1,000 free manual founder searches is INR 0. Estimated cost for a paid verifier is provider-dependent, but the documentation does not assume a specific package or claim that a check was performed.

# 8. Limitations and trade-offs

Resume extraction, relational migrations and live email verification are not implemented in the starter prototype. Real public company data may change, and the six displayed records are not a complete or continuously verified Indian startup database. Local JSON storage is suitable for a demo but not concurrent production use; the free hosting filesystem is temporary. Do not enter real personal data until persistent secure storage is configured. No emails are sent and no verification claim is made.

# 9. Beyond the product

The next phase is to add secure authentication, Prisma or SQLite persistence, resumable PDF parsing, CSV import validation, real matching tests, a founder contact research workflow, and an explicit test-send configuration that only accepts a confirmed user-owned address. Production use would also require consent, anti-abuse controls, rate limiting, audit logs, data retention rules and periodic source verification.
