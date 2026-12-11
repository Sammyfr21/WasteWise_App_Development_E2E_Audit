# WasteWise — End-to-end test and readiness report

Date: 2026-12-09
Project: `react_native_space` (Expo / React Native / Supabase)

## Result

**A true end-to-end run could not be completed in this environment.** The project archive is readable and the static source checks below passed, but package installation was blocked by unavailable network access and the project contains placeholder Supabase credentials. No live authentication, database, Storage, Realtime, or mobile-device workflow was executed.

## Checks completed

| Check | Result | Evidence / limitation |
|---|---|---|
| ZIP integrity | PASS | `unzip -t` reported no archive errors. |
| TypeScript/TSX syntax | PASS | 72 source files transpiled with TypeScript 5.8.3; zero syntax diagnostics. |
| Relative imports | PASS | Static scan found no unresolved relative imports. |
| `package.json` | PASS | JSON parsed successfully; scripts and dependency manifest readable. |
| Full TypeScript typecheck | BLOCKED | Dependencies and `expo/tsconfig.base` are absent because `node_modules` is not installed. |
| Dependency installation | BLOCKED | `corepack yarn install --immutable` could not reach `repo.yarnpkg.com` (DNS/network failure). |
| Expo bundling / native build | NOT RUN | Requires installed dependencies and an Expo build environment. |
| Supabase sign-up / sign-in | NOT RUN | `.env` contains placeholders; no real project credentials or test users supplied. |
| Database workflows / RLS / RPC | NOT RUN | No live Supabase backend available. |
| Photo Storage / signed URLs | NOT RUN | No live Storage buckets or policies available. |
| Realtime notifications | NOT RUN | No live Supabase Realtime configuration available. |

## Backend contract gaps found

The app calls these RPC functions: `admin_collector_stats`, `admin_overview`, `admin_set_active`, `admin_set_role`, `cancel_request`, `collector_add_note`, `collector_stats`, `collector_update_status`, `email_for_phone`, and `reschedule_request`. The current `SETUP.md` defines only `admin_overview` among these. The remaining RPCs must exist in the Supabase project with signatures matching the client calls.

The app reads `report_status_history`, but the current `SETUP.md` creates only `collection_status_history`. The database design document describes `report_status_history` as a separate table. The setup guide also needs to be reconciled with the full schema and RLS/storage policy design before it is used as a production migration.

The app expects these application tables: `profiles`, `waste_collection_requests`, `collection_status_history`, `environmental_reports`, `report_status_history`, `recycling_centers`, `payments`, `notifications`, and `feedback`. The app additionally accesses Storage bucket `report-photos`; the other bucket names are documented in `db_design.md` and `SETUP.md`.

## End-to-end test matrix — run against a configured test Supabase project

Use separate test accounts for resident, collector, and admin. Do not use real customer data.

| ID | Role | Action | Expected result |
|---|---|---|---|
| AUTH-01 | Resident | Register with valid email/profile fields | Auth user and resident profile are created; app enters resident area. |
| AUTH-02 | Resident | Sign out, then sign in | Session is restored/cleared correctly; correct role screen appears. |
| AUTH-03 | Resident | Sign in with unknown phone number | Clear error; no crash or false success. |
| RES-01 | Resident | Submit a waste request with a JPEG | Request is stored; photo is uploaded to `request-photos`; request appears in resident history. |
| RES-02 | Resident | Submit request with failed/unsupported photo upload | Request is not submitted; actionable error is shown. |
| ADM-01 | Admin | View incoming request | Request and resident details load. |
| ADM-02 | Admin | Assign an active collector | Request gets the collector and correct assigned status; resident sees updated status. |
| COL-01 | Collector | Open assigned job | Only assigned job details are visible to the collector. |
| COL-02 | Collector | Update status with proof photo | Photo is uploaded to `collection-photos` before status RPC succeeds; history is recorded. |
| COL-03 | Collector | Add a job note | Note is persisted; failure is not reported as success. |
| RES-03 | Resident | Refresh request detail after collector update | Latest status and status history are visible. |
| RES-04 | Resident | Cancel or reschedule an eligible request | RPC validates ownership and eligibility; database and UI reflect result. |
| RPT-01 | Resident | Submit environmental report with photo | Report and photo path persist; report appears in report history. |
| ADM-03 | Admin | Review and resolve report | Report status, assigned collector, and report history update correctly. |
| NOTIF-01 | Resident / Collector | Trigger status change | Correct recipient receives an in-app notification; unread count updates. |
| SEC-01 | All roles | Attempt cross-user record access | RLS denies access to other users' private requests, reports, photos, and payments. |
| SEC-02 | Collector | Attempt admin-only RPC | Request is rejected by database authorization. |

## What is needed to finish the live test

1. A dedicated Supabase test project URL and anon/public key in `react_native_space/.env` (never share a service-role key).
2. A completed and applied schema/RPC/RLS/Storage migration matching the current app.
3. Test login credentials for one resident, one collector, and one admin, or permission to create them in the test project.
4. An Android device or emulator with the app installed for the mobile workflow.

Once those are available, run `corepack yarn install --immutable`, `yarn typecheck`, `npx expo-doctor`, then execute the test matrix above on the test backend.
