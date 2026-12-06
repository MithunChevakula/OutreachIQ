# OutreachIQ — Testing Report

All automated tests and live browser walkthroughs below were executed locally against the final codebase in `D:\OutreachIQ`.

---

## 1. Automated Backend End-to-End Suite (`pytest`)

- **Command:** `cd D:\OutreachIQ\backend && .\.venv\Scripts\pytest.exe -v`
- **Test File:** [test_end_to_end.py](file:///D:/OutreachIQ/backend/tests/test_end_to_end.py)
- **Result:** `1 passed` (covers all 18 scenarios sequentially against an isolated SQLite test database seeded from `data/startups.csv`).

### Verified Scenarios
1. **User Registration (`POST /api/auth/register`):** Creates user + profile, returns JWT, rejects duplicate emails (`409 Conflict`).
2. **Login & Protected Route (`POST /api/auth/login`, `GET /api/auth/me`):** Rejects wrong passwords (`401`), issues valid token on correct credentials, retrieves current user.
3. **Resume Upload Validation (`POST /api/profile/resume`):** Rejects non-PDF `.txt` files (`400`) and invalid PDF bytes (`400`).
4. **Resume Text Extraction (`pypdf`):** Generates an in-memory PDF resume via `fpdf2` and verifies extraction of skills (`Python`, `FastAPI`, etc.), education, and projects.
5. **Profile Editing (`PUT /api/profile`):** Updates headline, preferred industries, locations, target roles, and recalculates `completion_score` (`>= 70`).
6. **Startup Database Loading & CSV Import (`GET /api/startups`, `POST /api/startups/import`):** Verifies 44+ seeded startups load and imports an additional CSV startup record.
7. **Startup Search & Filtering:** Filters by `industry=Generative AI` and `location=Bengaluru`, confirming `Sarvam AI` is returned.
8. **Contact Profile & Save Toggle (`GET /api/contacts/{id}`, `POST /api/contacts/{id}/save`):** Confirms source references load and save toggles persist.
9. **Match Score Calculation (`POST /api/matches/recalculate`):** Confirms scores across all contacts lie within `0–100` with 6-factor breakdown keys (`technical_skills`, etc.).
10. **Match Explanations (`GET /api/matches`):** Confirms factual match reasons are populated.
11. **Email Generation (`POST /api/emails/generate`):** Verifies generated body word count (`60–170` words) and `user_facts_used` attribution.
12. **Email Editing (`PUT /api/emails/{id}`):** Updates subject and status (`Ready`).
13. **Saving & Deleting Drafts (`GET /api/emails`, `DELETE /api/emails/{id}`):** Confirms persistence and deletion.
14. **Campaign Creation & Status Updates (`POST /api/campaigns`, `PUT /api/campaigns/{id}`):** Creates campaign with contacts and updates status to `Paused`.
15. **Outreach Status Updates (`GET /api/outreach`, `PUT /api/outreach/{id}`):** Updates status to `Follow-up Required` and saves notes.
16. **Dashboard Statistics (`GET /api/dashboard/stats`):** Verifies startup counts, generated drafts, test emails sent, and pending follow-ups.
17. **Test Email Safety Restrictions (`POST /api/emails/{id}/test-send`):** Confirms `recipient_email` and `.eml` `To:` header are locked strictly to the authenticated user's own email (`riya@example.com`).
18. **Empty, Error & Cross-User Isolation States:** Confirms `401` when unauthenticated and `404` when a different user (`demo@outreachiq.app`) attempts to modify another user's draft.

---

## 2. Frontend TypeScript & Production Build

- **Command:** `cd D:\OutreachIQ\frontend && npm run build` (`tsc -b && vite build`)
- **Result:** Exited with code `0`; built in `8.12s` into `frontend/dist/`.

---

## 3. Live Browser End-to-End Walkthrough & Interactive Fixes

Verified interactively in Chromium against the running FastAPI (`http://127.0.0.1:8000`) and Vite (`http://127.0.0.1:5173`) servers:
- **Demo & Account Auth:** Verified both `demo@outreachiq.app` and newly registered user accounts.
- **Overview, Profile, Discover Startups, People & Matches, Campaigns, Outreach Tracker, Settings:** Walked through every screen, chart, filter, modal, email generator, `.eml` test-send, and tracker update.

### Bugs Identified & Fixed During Testing
1. **Reserved `.local` Email Validation Error:** `demo@outreachiq.local` triggered a Pydantic `EmailStr` validation error (`special-use or reserved name`). Updated the demo seed account to `demo@outreachiq.app` and re-seeded SQLite.
2. **React StrictMode Duplicate Draft Creation:** Navigating via `Generate Email` inside `<StrictMode>` triggered `useEffect` twice in `CampaignsPage.tsx`. Added a `lastPreselectedRef` guard and synchronous clear before generating.
3. **Ephemeral JWT Secret Across Restarts & 401 Recovery:** Persisted local dev JWT signing key to gitignored `backend/.secret_key` and added automatic `401` session cleanup in `api.ts` + `useAuth.tsx` so stale tokens cleanly return to Sign In.
4. **Test-Send Confirmation UX & Toast Overlap:** Replaced error-sounding fallback wording with a green confirmation banner + upfront SMTP/preview indicator and moved toast notifications to top-right (`top-4 right-4`) so modal buttons are never covered.
5. **Follow-Up Date Typing & Calendar Picker:** Replaced raw controlled `<input type="date">` (which fired API updates mid-year typing) with a hybrid `FollowUpDateInput` supporting full 4-digit `DD-MM-YYYY` typing plus a calendar picker button, and fixed the tracker filter search width.
6. **Outreach Tracker Badge Wrapping & UI Palette Refresh:** Added `whitespace-nowrap` to `Badge.tsx` and refined the SaaS color palette (`#F6F8FC` canvas, indigo/blue/violet accents).
