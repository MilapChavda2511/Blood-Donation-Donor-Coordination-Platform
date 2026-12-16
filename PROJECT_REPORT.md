# LifeLink
## Blood Donation and Donor Coordination Platform

**Project report**  
**Project type:** Full-stack web application  
**Frontend:** React, TypeScript, Vite  
**Backend:** Laravel 12, PHP 8.2+  
**Database:** MySQL  

**Prepared for:** College project submission  
**Prepared by:** Milap Chavada  
**College / institution:** [Enter college or institution]  
**Department / course:** [Enter department and course]  
**Enrollment / roll number:** [Enter enrollment or roll number]  
**Project guide:** [Enter guide name]  
**Submission date:** 15 December 2026  

---

## 1. Executive summary

LifeLink is a web platform for finding willing blood donors and coordinating responses to blood requests. It brings a donor directory, a request board, and private offer management into one application. A person can create an account, register one or more donor profiles, manage availability, post a request, or offer units against another person's request.

The project emphasizes privacy and clear trust boundaries. Public donor listings exclude contact details and other private fields. Request listings conceal patient names. A donor must consent to share their phone number when making an offer, and the request owner must accept before the contact relay is revealed. The platform tracks offered units separately from accepted units, shows whether hospital details have been confirmed by a LifeLink administrator, and supports optional email reminders for donors to review their availability.

LifeLink is a coordination tool, not a medical system. It does not decide donor eligibility, determine blood compatibility, independently certify hospitals, or confirm that a donation took place. Qualified healthcare professionals remain responsible for medical decisions.

## 2. Problem statement

During an urgent need for blood, requesters may struggle to find available donors and keep track of several responses. Informal coordination can also expose personal contact details too early or make it unclear how many units are still needed.

LifeLink addresses these coordination problems by providing:

- A searchable directory of donors who consented to be listed.
- A common board for blood requests, with patient names kept private.
- Offers tied to donor profiles and requested unit counts.
- A private acceptance workflow with consent-based contact sharing.
- Separate indicators for hospital-detail verification and fulfillment.
- Donor-managed availability and optional readiness reminders.

## 3. Goals and scope

### Goals

1. Make it easier for a community to discover willing donors and open requests.
2. Keep account-only actions and private coordination behind authentication.
3. Give donors control over directory visibility, availability, and reminder preferences.
4. Track pending and accepted offers without overstating how much help is secured.
5. Communicate what the platform has and has not verified.
6. Provide a responsive interface for desktop, tablet, and mobile layouts.

### Scope boundaries

LifeLink does not provide medical advice, determine eligibility, guarantee a donor's availability, match blood compatibility, connect to hospital records, provide geospatial distance calculations, or record verified donation outcomes. The hospital indicator is a manual platform status set by an administrator; it is not external certification.

## 4. Users and permissions

| User type | Main capabilities |
|---|---|
| Signed-in requester | Post and manage owned requests; review offers; accept or decline offers; mark an owned request fulfilled. |
| Signed-in donor | Create and manage one or more donor profiles; choose availability and directory consent; opt into reminders; make offers using an available profile. |
| Administrator | Confirm or remove hospital-detail verification; may also fulfill a request. Admin access is granted operationally to an existing account. |
| Public directory/board consumer | Receives only the information exposed by the read-only public API, not private account coordination details. |

Authorization is enforced by the Laravel API, not only by hiding interface controls. Authenticated endpoints use Laravel Sanctum bearer tokens. Registration and login are rate limited.

## 5. Main features

### 5.1 Donor directory

The donor directory can display opted-in profiles and supports blood group and location/availability discovery. A profile can include the donor's name, blood group, city, area, availability, and contact information in the database; the public response omits private fields such as phone, age, account ownership, and reminder settings. A donor's directory consent controls whether the profile is publicly listed.

### 5.2 Multiple donor profiles

One account may manage multiple profiles. Each profile has its own availability, contact information, directory visibility, and readiness reminder preferences. Offers are associated with the selected donor profile, so the profile providing help is clear in the coordination workflow.

### 5.3 Blood requests and trust indicators

Signed-in users can create account-owned requests containing the blood group, hospital, city, requested units, urgency, and needed-by information. A public request response uses a generic label rather than exposing the patient name or owner ID.

Requests have a fulfillment lifecycle and a separate verification status:

- **Open:** The request is available for offers.
- **Matched:** Accepted units meet the requested total.
- **Fulfilled:** The owner or an administrator reports fulfillment.
- **Unverified:** Hospital details have not been confirmed by an administrator.
- **Hospital details confirmed:** A LifeLink administrator has manually confirmed the details.

Verification and fulfillment are distinct. A request can be fulfilled without being marked verified, and a verification indicator does not establish a medical outcome.

### 5.4 Multi-donor coordination

Donors can offer one or more units on an open request. The system keeps offered units separate from accepted units:

- **Offered units** describe help proposed by donors.
- **Accepted units** describe help accepted by the requester.
- **Remaining units** are calculated from the request total minus accepted units.

An offer does not reduce the remaining count until accepted. The backend checks the available units and performs acceptance using a transaction/lock to prevent concurrent acceptances from exceeding the request total. Request owners may accept fewer units than the donor offered.

### 5.5 Private contact relay

Contact information is shared only after both required actions:

1. The donor explicitly consents to sharing the selected profile's phone number when submitting the offer.
2. The request owner accepts the offer.

Once accepted, the requester can see the donor's phone number and the donor can see the request owner's account email. Before acceptance, the private coordination API withholds these details. Public directory responses do not disclose the donor phone number.

### 5.6 Donor readiness and reminders

Donors can mark each profile available or unavailable and opt in to an email reminder to review their status. The reminder interval can be 30, 60, or 90 days. The scheduled command sends only to opted-in donors whose reminder is due; SMTP configuration and a regularly running Laravel scheduler are required.

These reminders are prompts to review availability. They are not medical screening or eligibility decisions.

### 5.7 Coordination preview cards

The signed-in coordination screens contain read-only example cards for “Manage offers” and “Follow your offers.” They are explicitly labelled as demo previews, are not saved to the account, and do not create fake request or donor-response records.

## 6. Application architecture

The frontend is a React single-page application. It presents forms and screens, calls typed API helpers, and displays the returned data. The Laravel backend validates input, authenticates users, enforces permissions, applies coordination rules, and persists records in MySQL.

```mermaid
flowchart LR
    Browser[React + TypeScript UI] -->|JSON over HTTP, Sanctum token| API[Laravel 12 API]
    API --> Auth[Authentication and authorization]
    API --> Domain[Donor, request and offer rules]
    Domain --> DB[(MySQL)]
    Scheduler[Laravel scheduler] --> Reminders[Readiness reminder command]
    Reminders -->|Opt-in email| SMTP[Configured SMTP mailer]
    Admin[Administrator] -->|Manual verification action| API
```

### Technology choices

| Layer | Technology | Use |
|---|---|---|
| UI | React 19 | Component-driven application screens and interactions. |
| Language | TypeScript | Typed UI state, API payloads, and compile-time checks. |
| Build/dev server | Vite 8 | Local development server and production asset build. |
| Routing | React Router | Client-side page navigation. |
| Icons | Lucide React | Interface icon set. |
| API | Laravel 12 / PHP 8.2+ | JSON endpoints, validation, authorization, ORM, and scheduling. |
| Authentication | Laravel Sanctum | Bearer-token authentication for API requests. |
| Persistence | MySQL | User, donor, request, and response records. |
| Email | Laravel Mail / SMTP | Optional opt-in readiness reminders. |

### Important source locations

- Frontend screens and workflows: [`src/App.tsx`](src/App.tsx)
- Frontend API calls and data contracts: [`src/api.ts`](src/api.ts)
- Frontend domain data types: [`src/data.ts`](src/data.ts)
- API routes: [`backend/routes/api.php`](backend/routes/api.php)
- Request, offer, unit, verification, and fulfillment rules: [`backend/app/Http/Controllers/Api/BloodRequestController.php`](backend/app/Http/Controllers/Api/BloodRequestController.php)
- Donor profile and availability rules: [`backend/app/Http/Controllers/Api/DonorController.php`](backend/app/Http/Controllers/Api/DonorController.php)
- Authentication: [`backend/app/Http/Controllers/Api/AuthController.php`](backend/app/Http/Controllers/Api/AuthController.php)
- Reminder scheduling and admin command: [`backend/routes/console.php`](backend/routes/console.php)

## 7. Data model

The main persisted entities are:

| Entity | Purpose | Important relationships and data |
|---|---|---|
| `users` | Login identity and account-level permissions. | Owns donor profiles and blood requests; includes an administrator flag. |
| `donors` | Donor profile and its settings. | Belongs to a user; stores blood group, location, availability, directory consent, private phone, and reminder settings. An account can own multiple donor profiles. |
| `blood_requests` | Request details and lifecycle. | Belongs to its owner when account-created; includes requested units, verification status, fulfillment state, and public coordination details. |
| `blood_request_responses` | An offer from a donor profile against a request. | Belongs to a request, user, and donor profile; tracks status, offered units, accepted units, and contact-sharing consent. |
| Sanctum personal access tokens | API authentication tokens. | Used to authenticate the signed-in user on protected API routes. |

Database migrations establish and evolve these tables and relationships. The diagram and schema summary below show the final schema after all migrations have been applied.

### 7.1 Entity–relationship diagram

![LifeLink database entity relationship diagram](report-assets/database-er-diagram.svg)

The arrows show how the core records are associated. The optional ownership links preserve older donor and request records that predate account ownership. An offer always belongs to a request and a user; its donor profile link can be empty for legacy records.

### 7.2 Database tables and key fields

| Table | Primary key and foreign keys | Important columns |
|---|---|---|
| `users` | `id` (PK) | `name`, unique `email`, `email_verified_at`, hashed `password`, `remember_token`, `is_admin` (boolean, default false), timestamps. |
| `donors` | `id` (PK); nullable `user_id` → `users.id` (indexed FK) | `name`, `blood_group`, `city`, `area`, `age`, `phone`, `available` (default true), `verified`, `directory_consent` (default false), `email_reminders` (default false), `reminder_interval_days` (default 30), `availability_reviewed_at`, `next_readiness_reminder_at`, timestamps. |
| `blood_requests` | `id` (PK); nullable `user_id` → `users.id` (FK) | `patient`, `blood_group`, `hospital`, `city`, `units`, `urgency`, `needed_by`, `status` (default Open), `verification_status` (default Unverified), `fulfilled_at`, timestamps. |
| `blood_request_responses` | `id` (PK); required `blood_request_id` → `blood_requests.id`, required `user_id` → `users.id`, nullable `donor_id` → `donors.id` | `units_offered` (default 1), nullable `units_accepted`, `status` (default Pending), `contact_sharing_consent` (default false), `accepted_at`, timestamps. An index supports request/status lookups. |
| `personal_access_tokens` | `id` (PK); polymorphic `tokenable_type` + `tokenable_id` | Sanctum `name`, unique `token`, `abilities`, `last_used_at`, `expires_at`, timestamps. The polymorphic owner pair is not a normal `user_id` foreign key. |

### 7.3 Detailed explanation of each table

#### `users` — account and permissions

The `users` table stores a person's LifeLink login identity. Its `id` is the primary key used by other tables to associate records with their owner. The email address is unique, so two accounts cannot register the same email. Passwords are stored as hashes rather than readable passwords. The `is_admin` flag separates ordinary accounts from administrators; it defaults to false and is granted through the backend admin command rather than a registration form.

Account-level information stays separate from donor-specific information. A person can sign in once and manage several donor profiles without duplicating their login credentials.

#### `donors` — one record per donor profile

Each `donors` row represents one donor profile, not necessarily one user account. Its `id` is the profile's primary key. The nullable `user_id` foreign key connects an account-owned profile to `users.id`. The database allows multiple donor rows to reference the same user, which supports the feature where one account manages multiple donors.

The profile stores blood group and location for directory discovery, `available` for the donor's current self-reported readiness, and `directory_consent` for the donor's decision to appear in the public directory. The private `phone` and `age` columns remain in the database for authorized workflows but are excluded from public donor responses. Reminder preferences and timestamps are stored per donor profile, so each profile can have its own opt-in, interval, last review, and next due reminder.

The `user_id` is nullable to preserve profiles that predate account ownership. If an owning account is deleted, the foreign-key rule sets `user_id` to null instead of deleting the donor row.

#### `blood_requests` — request details and lifecycle

Each row represents one request for blood. The `id` primary key identifies the request, while nullable `user_id` connects it to the account that created it. The `patient` column is treated as private identifying information; public responses conceal it and use a generic request label instead.

The other request fields describe the coordination need: blood group, hospital, city, number of units, urgency, and the requested time (`needed_by`). The `status` column represents the request lifecycle, while `verification_status` separately represents whether an administrator confirmed the hospital details. `fulfilled_at` records when the request was marked fulfilled. Keeping verification separate from fulfillment avoids implying that a confirmed hospital means a donation occurred.

Accepted-unit totals are calculated from related accepted response records rather than stored as a second competing total on the request row. The remaining-unit count is the requested `units` minus the sum of accepted units. A nullable owner preserves earlier community requests that were created before account ownership; deleting an account sets this foreign key to null, retaining the request.

#### `blood_request_responses` — donor offers

Each response row represents one offer made by a signed-in user for a specific blood request. Three foreign keys describe the offer: `blood_request_id` identifies the request, `user_id` identifies the account that submitted it, and nullable `donor_id` identifies which of that account's donor profiles is offering help.

`units_offered` records how many units the donor proposes to give. `units_accepted` records how many units the requester accepts and remains null until acceptance. The `status` records whether the offer is pending, accepted, or declined. `contact_sharing_consent` stores the donor's explicit permission for contact sharing if accepted, and `accepted_at` records the acceptance time.

An offer is not the same as an accepted donation: pending offers do not reduce the request's remaining units. When an offer is accepted, the backend validates the requested amount and updates the accepted-unit total within a transaction. The schema allows multiple offers by one account on the same request, including offers from different donor profiles.

The request and submitting user are required for every offer. Deleting a request cascades to its offers because they cannot be meaningful without that request; deleting an account cascades to its submitted offers. `donor_id` is nullable so older offer rows can remain if their donor profile is deleted or was not associated during an earlier version of the schema.

#### `personal_access_tokens` — authenticated API access

Laravel Sanctum stores API tokens in `personal_access_tokens`. The pair `tokenable_type` and `tokenable_id` is polymorphic: together they identify which model owns a token. It is not a normal foreign key to `users.id`, which is why the table is described separately from the five domain relationships. Token abilities and expiry metadata support authenticated API access and token lifecycle management.

### 7.4 Example of how related rows work together

Suppose one account registers donor profiles **Profile A** and **Profile B**, then posts **Request R** for three units. Another account posts **Request S**. The first account can make an offer on Request S using Profile B. That offer row stores the IDs for Request S, the offering account, and Profile B, along with the offered unit count and contact-sharing consent.

If the requester accepts one of the two offered units, the offer status becomes accepted and `units_accepted` stores one. The public request board can then calculate that one unit has been accepted and two remain. Before acceptance, the offer remains pending, does not reduce the remaining count, and does not reveal the donor's phone number. This row-by-row design allows the platform to distinguish a proposal from accepted help.

### 7.5 Relationship cardinality and delete behavior

| Relationship | Cardinality | Database behavior and meaning |
|---|---|---|
| User → Donor profiles | One user can own zero or many profiles; each donor has zero or one user. | `donors.user_id` is nullable. Deleting its user sets the donor owner to null, preserving the profile record. |
| User → Blood requests | One user can own zero or many requests; each request has zero or one user. | `blood_requests.user_id` is nullable. Deleting its user sets the request owner to null. |
| User → Offers | One user can submit zero or many offers; every offer has one user. | `blood_request_responses.user_id` is required; deleting the user cascades to their offers. |
| Blood request → Offers | One request can receive zero or many offers; every offer belongs to one request. | `blood_request_responses.blood_request_id` is required; deleting the request cascades to its offers. |
| Donor profile → Offers | One donor profile can be used by zero or many offers; a response has zero or one donor profile. | `blood_request_responses.donor_id` is nullable; deleting a donor sets this reference to null. |

The final schema permits a user to send more than one offer for the same request, for example by selecting different donor profiles. Older requests and donor profiles may have a null owner, and older offer records may have no associated donor profile. Public API responses continue to hide patient names, owner IDs, and private donor fields.

## 8. API overview

All routes below are under `/api/v1`. Routes marked **Auth** require a Sanctum bearer token.

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `POST` | `/register` | Public, rate limited | Create an account. |
| `POST` | `/login` | Public, rate limited | Authenticate and issue a token. |
| `GET` | `/me` | Auth | Return the authenticated account. |
| `POST` | `/logout` | Auth | Revoke the current token. |
| `GET` | `/donors` | Public | List public, consenting donor profiles without private fields. |
| `POST` | `/donors` | Auth, rate limited | Create a donor profile for the current account. |
| `GET` | `/me/donors` | Auth | List the current account's donor profiles. |
| `PATCH` | `/me/donors/{id}` | Auth | Update an owned donor profile and readiness settings. |
| `GET` | `/blood-requests` | Public | Read the request board with private owner/patient details concealed. |
| `POST` | `/blood-requests` | Auth, rate limited | Create a request owned by the current account. |
| `GET` | `/my/blood-requests` | Auth | View owned requests and their offer coordination. |
| `GET` | `/my/offers` | Auth | View offers made by the current account. |
| `POST` | `/blood-requests/{id}/responses` | Auth, rate limited | Offer units using an available donor profile and record contact consent. |
| `POST` | `/blood-request-responses/{id}/accept` | Auth | Accept an offer for a request the user owns. |
| `POST` | `/blood-request-responses/{id}/decline` | Auth | Decline an offer for a request the user owns. |
| `PATCH` | `/blood-requests/{id}/verification` | Auth + admin | Confirm or remove hospital-detail verification. |
| `POST` | `/blood-requests/{id}/fulfill` | Auth + owner/admin | Mark a request fulfilled. |

The backend validates submitted values and checks permissions. Client-side checks are for usability; they do not replace server-side enforcement.

## 9. Privacy, security, and safety

### Privacy controls

- The public donor model hides phone number, age, account ownership, directory consent value, and reminder fields.
- Only directory-consenting donor profiles appear in public listings.
- Patient names and request owner IDs are concealed from the public request board.
- Offer identities and contact details are restricted to authenticated coordination views.
- Contact relay requires donor consent and requester acceptance.
- Demo preview cards are labelled and kept separate from stored coordination records.

### Authorization controls

- Authentication is applied to private account and coordination routes.
- The backend checks request ownership before acceptance, decline, or fulfillment.
- Hospital verification is restricted to users with administrator access.
- Registration does not allow a client to grant itself administrator privileges.
- Admin access is granted to an existing account with `php artisan lifelink:grant-admin <email>`.
- Authentication and selected create endpoints have request throttling.

### Safety boundaries

- Blood group display is informational and is not a compatibility decision.
- Availability is controlled by donors and is not an eligibility assessment.
- Only qualified healthcare professionals can determine eligibility and compatibility.
- “Hospital details confirmed” describes a manual LifeLink administrator action, not an external hospital certification.
- LifeLink does not claim that a request led to an actual donation or medical outcome.

## 10. User workflows

### Register and sign in

1. A user creates an account or signs in.
2. The frontend receives and uses a Sanctum token for authenticated API calls.
3. Account-only actions and coordination data are available after authentication.

### Register or manage donors

1. A signed-in user creates a donor profile.
2. They provide donor details and choose directory consent and availability.
3. The user can add more donor profiles and manage each separately.
4. The user may enable an email reminder and choose a supported interval.

### Post a request and coordinate offers

1. A signed-in requester creates a request.
2. The request is shown on the board without patient name or owner ID.
3. A donor chooses an available profile, offers units, and records consent for phone sharing if accepted.
4. The request owner reviews offers and accepts or declines.
5. Accepted units update the remaining-unit count; contact details are returned only after acceptance.
6. The owner or an administrator may mark the request fulfilled. An administrator may separately verify hospital details.

## 11. User interface screenshots

These screenshots were captured from the running local application. The coordination page includes clearly labelled example previews; they are illustrative and are not real account records.

### Sign-in screen

![LifeLink sign-in screen](report-assets/login.png)

### Community blood request board

![LifeLink blood request board with privacy-safe request display and unit tracking](report-assets/requests.png)

### Private offer coordination

![LifeLink coordination screen showing Manage offers and Follow your offers, with labelled demo previews](report-assets/coordination.png)

## 12. Local installation and operation

### Prerequisites

- Node.js and npm.
- PHP 8.2 or newer.
- Composer.
- MySQL.

### Setup

1. Create a MySQL database named `lifelink`.
2. In `backend/`, copy `.env.example` to `.env` and configure the database connection.
3. Install and initialize the backend from `backend/`:

   ```powershell
   composer run setup
   ```

4. Optionally add fictional local demonstration donors and requests:

   ```powershell
   php artisan db:seed
   ```

   The demo seeder is intended for local use and is idempotent. Its sample requests have no account owner and are for display only.

5. Start the API from `backend/`:

   ```powershell
   composer run serve
   ```

6. From the project root, install frontend packages and start Vite:

   ```powershell
   npm install
   npm run dev
   ```

7. Open the local Vite URL and create an account. To enable administrator verification, grant admin access to an existing account from `backend/`:

   ```powershell
   php artisan lifelink:grant-admin admin@example.com
   ```

### Optional email reminders

Configure SMTP values in `backend/.env`, including `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_SCHEME`, `MAIL_FROM_ADDRESS`, and `LIFELINK_FRONTEND_URL`. Run Laravel's scheduler regularly (for example, once per minute via Windows Task Scheduler):

```powershell
php artisan schedule:run
```

The scheduled reminder task runs at 09:00 according to the Laravel scheduler's configured timezone. Reminder emails are sent only to donors who opted in and are due.

### API base URL

The frontend defaults to `http://127.0.0.1:8000/api/v1`. Set `VITE_API_BASE_URL` in the root `.env` file to use a different backend URL.

## 13. Validation and testing

The project includes frontend build and lint commands:

```powershell
npm run build
npm run lint
```

The project does not currently include a configured automated PHP feature-test suite. Earlier implementation validation included frontend builds and linting, PHP syntax checks, Laravel route/scheduler checks, and isolated SQLite smoke checks for migrations and core privacy/unit-count behavior. These are useful checks, but they are not a substitute for a maintained automated suite.

Recommended automated backend tests include:

- Public donor responses never contain phone, age, owner, or reminder fields.
- Patient name and request owner are hidden from public request responses.
- An offer's contact details stay hidden until donor consent and owner acceptance.
- Users cannot accept or decline offers on requests they do not own.
- Concurrent or excessive acceptances cannot exceed requested units.
- Only administrators can change verification status.
- Only the owner or an administrator can mark a request fulfilled.
- Reminder emails are sent only to opted-in donors whose reminder is due.

## 14. Limitations and future enhancements

### Current limitations

- Hospital-detail verification is manual and has no external hospital integration.
- Reminder delivery requires valid SMTP setup and scheduler operations.
- The application does not currently determine geographic distance or use a live map.
- Donation outcomes are not tracked; the dashboard does not claim completed lives helped.
- Automated backend feature tests are not currently configured.
- The current token-in-browser-storage approach is suitable for a student application but deserves a production security review; secure HttpOnly cookie authentication could be considered.
- Demo previews in coordination screens are illustrative UI content, not persisted requests or offers.

### Possible future work

1. Add comprehensive automated API tests and CI checks.
2. Add an audit log for admin verification and contact-sharing transitions.
3. Add account deletion, data-retention controls, and privacy export.
4. Add stronger account verification and operational monitoring for email delivery.
5. Add notifications for offer acceptance, decline, or request status changes.
6. Explore consent-based map/distance search without exposing precise donor locations.
7. Add carefully governed donation outcome reporting, clearly distinguishing self-reported and verified outcomes.

## 15. Conclusion

LifeLink demonstrates a full-stack approach to community blood-donation coordination. Its central value is not only the donor list or request board, but the workflow connecting them: account ownership, donor-selected availability, multiple profiles, unit-level offer tracking, explicit consent, and private contact relay. Trust indicators and reminder features add operational context while preserving a clear boundary between coordination and medical judgment.

For deployment beyond a local or academic demonstration, the next priorities should be automated authorization/privacy tests, production authentication review, database and email operations, and a transparent audit process for administrator actions.

## Related project documentation

- [Project setup and API notes](README.md)
- [Viva preparation questions and answers](VIVA_PREPARATION.md)
