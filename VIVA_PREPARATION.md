# LifeLink Viva Preparation

This guide contains likely viva questions and detailed answers based on the current LifeLink project. Use the answers as a guide and explain them naturally rather than memorizing them word for word.

## 1-minute project introduction

> **LifeLink** is a blood donation and donor coordination platform built with React and TypeScript on the frontend and Laravel on the backend. It helps people browse available donors and post blood requests. Signed-in donors can offer specific units, and request owners can accept offers and coordinate privately. The platform tracks offered and accepted units separately, shows whether hospital details have been confirmed by an administrator, and lets donors manage their availability and opt into email reminders. Contact details are shared only after the donor consents and the requester accepts. LifeLink supports coordination; medical professionals remain responsible for confirming blood compatibility and donor eligibility.

## Project and design

### 1. What problem does LifeLink solve?

People seeking blood may have difficulty finding available donors and coordinating multiple offers. LifeLink provides a shared request board, a searchable donor directory, and a way to track offers against the units requested.

### 2. Who are the main users?

- **People requesting blood:** Post and manage requests.
- **Donors:** Create a profile, manage availability, and offer help.
- **Administrators:** Confirm hospital details and assist with request trust indicators.

Visitors can browse public information, but must sign in to create profiles, post owned requests, and participate in private coordination.

### 3. What makes the project distinctive?

It combines donor discovery with privacy-conscious coordination. Requesters can accept some or all of an offer, see remaining units, and share contact details only after both parties consent. It also distinguishes a request's verification status from its fulfillment status.

### 4. What is the project's main safety principle?

LifeLink coordinates people; it does **not** make medical decisions. Blood-group suggestions are informational. A qualified healthcare professional must confirm compatibility and donor eligibility.

### 5. What does the app deliberately not claim?

It does not claim that a donor is medically eligible, that a hospital has been independently verified by an external service, or that a posted request has resulted in a completed donation. "Hospital details confirmed" means a configured LifeLink administrator changed that status.

## Architecture and technology

### 6. What technologies did you use?

- **Frontend:** React, TypeScript, Vite, React Router, and Lucide icons.
- **Backend:** Laravel 12 and PHP 8.2+.
- **Database:** MySQL.
- **Authentication:** Laravel Sanctum bearer tokens.

### 7. How is the application organized?

The React application calls a JSON API. Laravel handles authentication, validation, authorization, business rules, and persistence. MySQL stores users, donor profiles, blood requests, and responses.

The frontend API helpers are in `src/api.ts`; API routes are in `backend/routes/api.php`.

### 8. Why use React and TypeScript?

React makes it practical to build reusable screens and forms. TypeScript catches many errors during development—for example, mismatched request or donor data shapes—before they reach the browser.

### 9. Why use Laravel?

Laravel provides routing, validation, ORM relationships, migrations, authentication integration, and scheduling. That lets the project implement API behavior using established framework patterns rather than custom infrastructure.

### 10. Why is the app split into frontend and backend?

The frontend handles presentation and user interaction; the backend is the trusted source for access control and business rules. For example, hiding a button in React improves the interface, but the backend must still check that the user is allowed to accept an offer.

### 11. Where is the main frontend logic?

The main screens and interactions currently live in `src/App.tsx`. Shared domain types are in `src/data.ts`, and API functions and payload types are in `src/api.ts`.

## Database and API

### 12. What are the main database entities?

- **Users:** Login identity and administrator flag.
- **Donors:** One or more user-owned donor profiles, each with its own availability, reminders, and private contact data.
- **Blood requests:** Request details and ownership.
- **Blood request responses:** A donor's offer against a request, including offered units, accepted units, status, and contact-sharing consent.

### 13. How are the tables related?

A user can own multiple donor profiles and create blood requests. A request can have many responses; each response belongs to a user, a donor profile, and a request. Foreign keys maintain these relationships.

### 14. What is a migration?

A migration is a versioned database schema change. It allows developers to create or alter tables consistently across environments. LifeLink's migrations add request ownership, donor reminder preferences, response unit fields, and administrator status.

### 15. What API endpoints are most important?

- `POST /api/v1/register` and `POST /api/v1/login`
- `GET /api/v1/donors` and authenticated `POST /api/v1/donors`
- `GET /api/v1/blood-requests` and authenticated `POST /api/v1/blood-requests`
- `POST /api/v1/blood-requests/{id}/responses`
- `GET /api/v1/my/blood-requests` and `GET /api/v1/my/offers`
- Offer accept/decline endpoints
- Donor availability and reminder settings at `/api/v1/me/donors`

The complete route list is in `backend/routes/api.php`.

### 16. How does validation work?

Laravel validates submitted data on the server—for example, required fields, allowed blood groups, valid unit counts, and allowed reminder intervals. Frontend validation improves usability, but backend validation is authoritative because API requests can be made without the UI.

### 17. How are errors handled?

The API returns appropriate HTTP errors for invalid input, unauthorized actions, and conflicts. The frontend displays those errors to the user rather than treating failed requests as successful.

## Request and contact workflow

### 18. How does a blood request get created?

A signed-in user submits the patient/contact label, blood group, hospital, city, number of units, urgency, and needed-by value. The backend associates the request with the authenticated user and starts it as **Open** and **Unverified**.

The public board displays a generic request label rather than the patient's name. The owner can see their own label in private coordination.

### 19. How does a donor offer help?

A signed-in user needs an available donor profile. They choose which profile is offering, how many units it can offer, and explicitly consent to share that profile's phone number if the requester accepts. The offer is saved as **Pending**.

### 20. How does private contact sharing work?

It requires two actions:

1. The donor checks the consent box when submitting an offer.
2. The request owner accepts the offer, with the interface explaining what contact information will be shared.

After acceptance, the request owner can see the donor's phone number, and the donor can see the request owner's account email. Before acceptance, those contact details are not returned by the private coordination endpoints.

### 21. What can the public see?

The public request board shows the information needed to coordinate, such as blood group, hospital, city, urgency, and unit totals. It hides patient names, owner IDs, and responder identities. The public donor directory only lists donors who consented to directory visibility; private fields such as phone, age, and reminder settings are omitted.

### 22. What happens when multiple donors offer units?

The system tracks **offered units** separately from **accepted units**. An offer does not reduce the remaining-unit total. Only units the requester accepts reduce the remaining count. The requester can accept fewer units than the donor offered.

### 23. How is over-accepting prevented?

The backend checks how many units have already been accepted and rejects an acceptance that exceeds the remaining amount. Acceptance runs in a database transaction and locks the request while calculating the updated total, reducing the chance that two simultaneous acceptances overfill it.

### 24. What do the request statuses mean?

- **Open:** Offers can be submitted or accepted.
- **Matched:** The requested number of units has been accepted.
- **Fulfilled:** The requester or an administrator reports the request fulfilled.

Verification is tracked separately: **Unverified** or **Hospital details confirmed**. A request can therefore be fulfilled even if its hospital details were never confirmed.

## Trust, permissions, and privacy

### 25. Who can confirm hospital details?

Only a configured administrator. A request owner cannot mark their own hospital details as confirmed. Admin access is stored on the user record and granted from the backend using the `lifelink:grant-admin` Artisan command.

### 26. Who can mark a request fulfilled?

The request owner or an administrator. The backend checks that permission; a user cannot gain access simply by changing frontend state.

### 27. What happens to records created before ownership was added?

They remain visible but have no owner. They cannot participate in the private relay because there is no authenticated request owner to accept offers. This avoids assigning old records to the wrong account.

### 28. How is donor privacy protected?

Donor contact details are not returned by the public directory. They are shared with the requester only after the donor consents and the requester accepts the offer. If a donor marks themselves unavailable, their pending offers are closed.

### 29. How is administrator access protected?

Regular registration does not let a user set the admin flag. An operator must grant access to an existing account through the backend Artisan command. The API checks the stored admin flag before permitting verification changes.

### 30. Is storing tokens in browser storage completely risk-free?

No. The frontend stores the Sanctum token in browser storage to authenticate API requests. This is simple for a student application, but browser storage can be exposed if the app has a cross-site scripting vulnerability. A production system should consider secure HttpOnly cookies, strong content security policies, and additional security review.

### 31. What privacy improvements would you make next?

I would add an audit trail for verification and contact-sharing actions, account deletion/data-retention controls, stronger account verification, and a more restrictive production authentication setup. I would also review whether every public request field is necessary.

## Donor readiness and email reminders

### 32. How do donor availability settings work?

A signed-in donor can update whether they are currently available. The public directory reflects that status, and the backend checks availability before accepting a new offer. Availability is not treated as a medical eligibility decision.

### 33. How do email reminders work?

A donor can opt in and choose a 30-, 60-, or 90-day interval. Saving their readiness settings records when availability was reviewed and schedules the next reminder. The Laravel scheduler runs the reminder command daily and sends only to donors who opted in and are due.

### 34. Will reminders work immediately after cloning the project?

Not without configuration. The backend needs valid SMTP settings in `backend/.env`, and the Laravel scheduler must be run regularly. No email credentials are committed to the project. Scheduling instructions are documented in `README.md`.

### 35. What does the reminder email say?

It asks the donor to review their availability and explicitly states that it is not a medical eligibility assessment. The email links to the donor settings page.

## Running and testing

### 36. How do you run the project?

From the project root, run `npm install` and `npm run dev`. In `backend/`, configure the database, run migrations, and start Laravel with `php artisan serve`.

### 37. What setup is needed for the database and administrator?

From PowerShell:

```powershell
Set-Location .\backend
php artisan migrate
php artisan lifelink:grant-admin admin@example.com
php artisan serve
```

The admin account must already exist. Set SMTP values in `backend/.env` before enabling real email delivery.

### 38. What checks have you run?

The frontend production build and lint pass. Changed PHP files pass syntax checks; Laravel registers the API routes and scheduled reminder command. The migrations and core privacy/unit-count behavior were also smoke-tested against an isolated in-memory SQLite database, so that test did not alter the configured MySQL database.

### 39. Are there automated tests?

The project does not currently have a configured PHP test suite. For a production-quality next step, I would add Laravel feature tests for authorization, mutual-consent contact access, unit over-acceptance, admin-only verification, and reminder opt-in behavior.

## Limitations and future work

### 40. How is hospital verification performed?

Currently, a LifeLink administrator manually changes the status. The app does not contact a hospital or validate documents automatically. The indicator should be understood as a platform trust signal, not a medical certification.

### 41. Does the app calculate donor distance or use a live map?

The current directory filters by city or neighborhood; it does not calculate real geospatial distance or use a live maps service. That could be added with consent-aware location handling and an appropriate mapping/geocoding provider.

### 42. What would you improve next?

I would prioritize:

1. Automated backend tests and stronger integration testing.
2. Admin review tooling and an audit log.
3. Better request lifecycle notifications.
4. Production authentication and privacy review.
5. Email delivery and scheduler monitoring.
6. Optional geospatial search, with explicit location consent.
7. Donation outcome tracking, while avoiding unsupported medical claims.

## File map

- Frontend screens and coordination flows: `src/App.tsx`
- Frontend API calls and data contracts: `src/api.ts`
- Domain types: `src/data.ts`
- API routes: `backend/routes/api.php`
- Request, offer, unit, verification, and fulfillment rules: `backend/app/Http/Controllers/Api/BloodRequestController.php`
- Donor profile and availability rules: `backend/app/Http/Controllers/Api/DonorController.php`
- Authentication responses: `backend/app/Http/Controllers/Api/AuthController.php`
- Email reminder scheduling and admin command: `backend/routes/console.php`
- Setup and API documentation: `README.md`
