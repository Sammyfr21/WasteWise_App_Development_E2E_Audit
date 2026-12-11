# WasteWise bug-fix notes

This pass preserves the existing Expo Router application and its resident, collector, and administrator flows.

## Changes made

- Supabase credentials are now read from `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` in `react_native_space/.env`.
- Added a friendly configuration check so login and registration explain when Supabase credentials have not been configured.
- Reworked auth initialization to use the Supabase `INITIAL_SESSION` event instead of racing `getSession()` against the auth listener; profile loading is guarded against stale user responses.
- Added a shared image upload helper that checks local image reads, empty files, supported MIME types, and Supabase Storage upload errors.
- Resident collection requests and environmental reports now stop and show an error if a selected photo cannot be uploaded; they no longer silently submit with a missing attachment.
- Collector proof-photo upload must succeed before the collection status RPC is called.
- Collector note submission now checks the RPC result and reports failures instead of always showing success.
- Signed image URL loading now handles errors, clears stale URLs, and ignores responses after unmount or path changes.
- Corrected environmental report history to use `report_status_history`; the database trigger already records status changes, so the duplicate client-side history insert was removed.
- Corrected the environmental report photo bucket reference to `report-photos`.
- Updated `SETUP.md` to match the storage bucket names and environment-variable configuration in the application and database design.
- Added a `typecheck` package script.

## Verification performed

- Parsed all 74 TypeScript/TSX source files with the installed TypeScript transpiler: no syntax errors.
- Checked relative imports across all 74 source files: all resolve.
- Checked the package manifest JSON.

## Still required before production

- Copy `.env.example` to `.env` and enter the real Supabase Project URL and anon/public key.
- Install dependencies (`corepack yarn install --immutable`) and run `yarn typecheck` and the Expo app.
- Apply and verify the database schema, RLS policies, RPC functions, and private Storage bucket policies in the actual Supabase project.
- Test sign-in, sign-up, resident request/report submission, collector job transitions, photo access, and administrator workflows against that backend.

A full typecheck, native build, and live Supabase integration test could not be run in this environment because dependencies were not installed and package-registry network access was unavailable. No service-role key or real backend credentials were included in the supplied project.
