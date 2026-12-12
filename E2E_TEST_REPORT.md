# WasteWise — End-to-end test and readiness report

Date: 2026-12-12
Project: `react_native_space` (Expo / React Native / Supabase)

## Result

**A full end-to-end run is still incomplete.** Core Supabase tables were reachable with the public key and an unauthenticated call to `admin_overview` was correctly rejected. Resident sign-in repeatedly returned `invalid_credentials`; authenticated resident, collector, and admin workflows have not been verified. Local dependencies are not installed, so typecheck, Expo bundling, and device testing remain blocked.

## Checks completed

| Check | Result | Evidence / limitation |
|---|---|---|
| ZIP integrity | PASS | `unzip -t` reported no archive errors. |
| TypeScript/TSX syntax | PASS | 72 source files transpiled with TypeScript 5.8.3; zero syntax diagnostics. |
| Relative imports | PASS | Static scan found no unresolved relative imports. |
| `package.json` | PASS | JSON parsed successfully; scripts and dependency manifest readable. |
| Full TypeScript typecheck | BLOCKED | Dependencies are absent. Yarn 4 reports the project locator missing from its lockfile; `npm ci` reports the package lock is out of sync. |
| Dependency installation | BLOCKED | `yarn.lock` is Yarn v1 while `package.json` selects Yarn 4.13; `package-lock.json` also fails `npm ci` consistency checks. |
| Expo bundling / native build | NOT RUN | Requires installed dependencies and an Expo build environment. |
| Supabase table reachability | PASS | Read-only REST probes reached `recycling_centers`, `profiles`, `payments` and `notifications`. |
| Admin RPC authorization | PASS | Anonymous `admin_overview` request returned `Admin authorization required`. |
| Supabase resident sign-in | BLOCKED | Test sign-in returned `invalid_credentials`; credentials/setup require resolution. |
| Database workflows / authenticated RLS | NOT VERIFIED | No resident, collector or admin authenticated workflow completed. |
| Photo Storage / signed URLs | NOT RUN | No live Storage buckets or policies available. |
| Realtime notifications | NOT VERIFIED | Publication config has not been confirmed with a live subscription. |
| Typecheck / Expo build | NOT RUN | `node_modules` is absent and package-manager invocation is unavailable in this environment. |

## Current source fixes still requiring migration

The follow-up source changes address community assignment, server-side slot/date validation, relationship-safe contact lookup, announcement authorization, and duplicate cancellation history. **They are not applied to the live project until the updated `supabase_production_hardening.sql` is run.** Authenticated policy behavior, Storage policies and Realtime publication still require real workflow tests.

## End-to-end test matrix — run against a configured test Supabase project

Use separate test accounts for resident, collector, and admin. Do not use real customer data.

| ID | Role | Action | Expected result |
|---|---|---|---|
| AUTH-01 | Resident | Register with valid email/profile fields | Auth user and resident profile are created; app enters resident area. |
| AUTH-02 | Resident | Sign out, then sign in | Session is restored/cleared correctly; correct role screen appears. |
| AUTH-03 | Resident | Sign in with unknown phone number | Clear error; no crash or false success. |
| RES-01 | Resident | Submit a waste request with a JPEG | Request is stored; photo is uploaded to `request-photos`; request appears in resident history. |
| RES-05 | Resident | Submit request/report from a non-Tarkwa profile | Both records use the resident's profile community, regardless of client-supplied values. |
| RES-06 | Resident | Insert a past, Sunday, >30-day or 11th same-slot request through REST | Database rejects each invalid/over-capacity request, including concurrent submissions. |
| RES-02 | Resident | Submit request with failed/unsupported photo upload | Request is not submitted; actionable error is shown. |
| ADM-01 | Admin | View incoming request | Request and resident details load. |
| ADM-02 | Admin | Assign an active collector | Request gets the collector and correct assigned status; resident sees updated status. |
| COL-01 | Collector | Open assigned job | Only assigned job details are visible to the collector. |
| COL-04 | Collector | Read assigned job contact details | Contact RPC returns only the other participant's name, phone and avatar; unrelated IDs return no rows. |
| COL-02 | Collector | Update status with proof photo | Photo is uploaded to `collection-photos` before status RPC succeeds; history is recorded. |
| COL-03 | Collector | Add a job note | Note is persisted; failure is not reported as success. |
| RES-03 | Resident | Refresh request detail after collector update | Latest status and status history are visible. |
| RES-04 | Resident | Cancel or reschedule an eligible request | RPC validates ownership and eligibility; database and UI reflect result. |
| RPT-01 | Resident | Submit environmental report with photo | Report and photo path persist; report appears in report history. |
| ADM-03 | Admin | Review and resolve report | Report status, assigned collector, and report history update correctly. |
| NOTIF-01 | Resident / Collector | Trigger status change | Correct recipient receives an in-app notification; unread count updates. |
| ADM-04 | Admin | Send announcement to each supported audience | RPC creates one announcement and notifies only active users in that audience. |
| RES-07 | Resident | Cancel one eligible request | Exactly one cancellation history entry is written. |
| SEC-01 | All roles | Attempt cross-user record access | RLS denies access to other users' private requests, reports, photos, and payments. |
| SEC-02 | Collector | Attempt admin-only RPC | Request is rejected by database authorization. |

## What is needed to finish the live test

1. A dedicated Supabase test project URL and anon/public key in `react_native_space/.env` (never share a service-role key).
2. A completed and applied schema/RPC/RLS/Storage migration matching the current app.
3. Test login credentials for one resident, one collector, and one admin, or permission to create them in the test project.
4. An Android device or emulator with the app installed for the mobile workflow.

Once those are available, run `corepack yarn install --immutable`, `yarn typecheck`, `npx expo-doctor`, then execute the test matrix above on the test backend.
