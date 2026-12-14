<screens>

## Global
- **Supabase config**
  - `lib/config.ts` holds `SUPABASE_URL` and `SUPABASE_ANON_KEY` as literal string constants. SETUP.md tells the owner to paste their values there.
  - No .env file, no env vars, never a service_role key.
  - `lib/supabase.ts` creates the client with AsyncStorage session persistence and `detectSessionInUrl` true on web.
- **AuthProvider** (`context/AuthContext.tsx`)
  - Exposes `session`, `profile` (the row from `profiles`), `role`, `isLoading`, `signIn(identifier, password)`, `signUp(data)`, `signOut()`, `refreshProfile()`.
  - Subscribes to `supabase.auth.onAuthStateChange`.
  - `isLoading` stays true until the session AND the profile are both loaded.
  - These methods never navigate.
- **NotificationsProvider**
  - Keeps `unreadCount` and a Realtime subscription on `notifications` filtered `user_id=eq.<uid>`.
  - Updates the bell badge everywhere.
- **Loading, empty and error states**: every data screen has all three.
  - Loading: skeleton cards in #EEF3EE.
  - Empty: an icon in a tinted circle, a title, one line of copy and one primary button.
  - Error: a red-tinted card with the message and a Retry button.
- **Snackbar**: all success and error messages use the react-native-paper Snackbar.
- **Lists**: long lists use @shopify/flash-list with pull-to-refresh.
- **Photos**: expo-image with a placeholder, a 200ms fade-in and a broken-image fallback icon.
- **Photo uploads**: expo-image-picker (camera or library), compressed to 1280px. The file is uploaded to a Supabase Storage bucket and its path is saved on the row. Display uses `createSignedUrl` (1 hour) through the `useSignedUrl(bucket, path)` hook.

## 1. Splash (`components/Splash.tsx`)
- Shown by every guard while `isLoading`, and also as the native splash.
- Deep green (#1B5E20) full screen.
- Centre: a white rounded-square logo mark (Ionicons `leaf` inside a recycle ring, lime #8BC34A), "WasteWise" in display 32 white, and the tagline "A Cleaner Community Starts With You." in body 15 at 80% white.
- A small white ActivityIndicator at the bottom.

## 2. Onboarding (`app/onboarding.tsx`)
- Shown on first launch only; AsyncStorage key `ww_onboarded`.
- A horizontal pager with 4 slides, each with:
  - a top 55% tinted band (#E8F5E9) holding a large Ionicons illustration composition inside concentric circles;
  - a title (title 24);
  - one line of body text.
- Slides:
  1. "Request waste collection" (`trash-bin`): book a pickup in a minute.
  2. "Track your collector" (`navigate`): live status from pending to completed.
  3. "Report environmental problems" (`megaphone`): illegal dumping, overflowing bins, blocked drains.
  4. "Recycle responsibly, keep communities clean" (`leaf`).
- Dot indicator.
- Bottom row: "Skip" text button on the left, "Next" primary button on the right. On the last slide the right button is "Get Started" (full width).
- Skip and Get Started set the flag through `OnboardingContext.complete()`. The root index re-renders and shows login.

## 3. Login (`app/auth/login.tsx`)
- Top hero band: deep green with a curved bottom edge, the logo and "Welcome back".
- Form card fields:
  - "Email or phone number": email signs in directly; a phone number is sent to the server-side `phone-password-sign-in` Edge Function, which returns session tokens without disclosing the account email.
  - Password: eye toggle inside the field.
- "Forgot password?" link pushes forgot-password.
- "Log In" primary button with a loading state.
- "New to WasteWise? Create account" pushes register.
- Errors show inline: wrong credentials, or "Your account is suspended" when signed in but `is_active=false` (the guard handles this).

## 4. Register (`app/auth/register.tsx`)
- Scrollable form:
  - Full name
  - Email
  - Phone (Ghana format, `+233` or `0` followed by 9 digits)
  - Password (min 8, with a strength hint)
  - Confirm password
  - Residential address
  - Community dropdown: Tarkwa, Prestea, Takoradi, Accra, Sekondi, Bogoso
  - Account type segmented control: Household / Business
- Validation is inline per field. The submit button stays disabled until the form is valid.
- "Create Account" calls `supabase.auth.signUp` with metadata `{full_name, phone, address, community, account_type}`. A database trigger creates the profile with role `resident`.
- If email confirmation is on and no session is returned: a success card "Check your email to confirm your account" with a "Back to login" button.

## 5. Forgot Password (`app/auth/forgot-password.tsx`) and Reset Password (`app/auth/reset-password.tsx`)
- **Forgot**: email field, then `resetPasswordForEmail(email, {redirectTo: Linking.createURL('/auth/reset-password')})`, then a success message.
- **Reset**: opened from the email deep link. It reads the recovery session, shows New password and Confirm fields, and calls `updateUser({password})`. On success it shows a Snackbar and calls signOut, so the user sees login.

## 6. Suspended (`app/suspended.tsx`)
- Shown by guards when `profile.is_active=false`.
- Content: an icon, "Account suspended", "Contact your WasteWise administrator" and a Log Out button.

## RESIDENT

### 7. Home tab (`app/resident/index.tsx`)
- **Hero band**
  - Deep green, rounded bottom 24.
  - Left: avatar (photo or initials circle in lime), "Good morning, Ama" (title 22 white) and a community chip with a location icon ("Tarkwa").
  - Right: bell icon with a red unread badge; tap pushes Notifications.
- **Focal card** (overlaps the band)
  - When an active request exists, "Active request" shows: ref WW-2025-00012, category icon and name, a status badge, a mini 7-dot progress bar, the scheduled date and slot. Tap pushes request detail.
  - With no active request it becomes an inviting card: "No pickups booked", "Book a collection in under a minute" and a "Request Collection" button.
- **Summary cards**: a row of 2 white stat cards, Pending (count of statuses pending through in_progress) and Completed (collected or completed).
- **Quick actions**: a 2x2 grid of tinted tiles (#E8F5E9 with a green icon), each pushing a screen:
  - Request Collection: request/new
  - Report Problem: switches to the Report tab
  - Find Recycling: Recycling tab
  - Track Request: Requests tab
- **Upcoming collection card**: the next scheduled non-cancelled request with a date block (day number large), slot and address. Link: "View schedule" pushes Schedule.
- **Recycling tip of the day**: a lime-tinted card (#F1F8E9), lightbulb icon, tip text from a static array of 30 indexed by day-of-year, and "Learn more" pushing Education.
- **More row**: list rows for Payments (with the outstanding GHS amount on the right) and Recycling Guide.
- **Data**: profile, own requests (limit 50) and own unpaid payments. Realtime refresh on request changes.

### 8. Requests tab (`app/resident/requests.tsx`)
- Header "My Requests" with a "+ New" button that pushes request/new.
- Filter chips: All, Active, Completed, Cancelled.
- FlashList of request cards. Each card shows:
  - left: a category icon in a tinted circle;
  - ref (caption, monospace-ish), category name, address (1 line), scheduled date and slot;
  - status badge on the right.
- Pull-to-refresh plus Realtime updates.
- Empty state: "No requests yet" with a Request Collection button.

### 9. Request Collection (`app/resident-screens/request/new.tsx`)
- Stack screen titled "Request Collection". Sections in white cards:
  1. **Waste type**: a 4x2 grid of selectable tiles with icons:
     - Plastic (`bottle-soda-outline`)
     - Paper & Cardboard (`package-variant`)
     - Metal (`silverware-fork-knife`)
     - Glass (`glass-fragile`)
     - Organic (`food-apple-outline`)
     - General (`trash-can-outline`)
     - E-Waste (`laptop`)
     - Mixed (`recycle`)
     - Tile style: MaterialCommunityIcons; the selected tile has a green border and a lime check.
  2. **Details**: description (multiline), quantity stepper "Estimated bags" (1–50).
  3. **Location**: address (prefilled from the profile) and a "Use My Location" outlined button.
     - The button calls expo-location permission, then the current position, then reverse geocode to fill the address.
     - Shows a lat/lng confirmation row with a check icon.
     - Coordinates are validated: lat between -90 and 90, lng between -180 and 180.
  4. **Schedule**: date picker strip of the next 30 days, horizontally scrollable day pills.
     - Sundays and fully booked dates are greyed and struck.
     - Time slot chips: Morning 7–10, Midday 10–1, Afternoon 1–4. Full slots are disabled and labelled "Full".
     - Availability comes from RPC `get_slot_availability(community, from, to)`.
  5. **Additional instructions** (optional multiline).
  6. **Photo (optional)**: a dashed upload tile with a preview and remove button.
- Sticky bottom button "Submit Collection Request".
- Submit flow:
  - Upload the photo to bucket `request-photos/<uid>/<uuid>.jpg`.
  - Insert into `waste_collection_requests`; the trigger sets the ref, the status history row and admin notifications.
  - On success, replace with a success screen state: a lime check, "Request submitted", the ref in large text, and buttons "Track Request" (replaces to detail) and "Back to Home".

### 10. Request Detail (`app/resident-screens/request/[id]/index.tsx`)
- Header card: ref (title), category chip, status badge, created date.
- **Vertical stepper** over 7 steps:
  - Pending, Approved, Collector Assigned, On the Way, In Progress, Collected, Completed.
  - Done steps: filled green circle with a check.
  - Current step: lime ring that pulses (reduced-motion: static).
  - Future steps: grey.
  - If cancelled or rejected: the stepper is replaced by a red/grey banner with the reason.
- **Details card**: address, scheduled date and slot, estimated time (`estimated_time` if set, else the slot window), quantity, description, instructions, request photo thumbnail (tap opens a full-screen viewer).
- **Collector card** (when assigned): avatar or initials, name, phone with a call button (`Linking tel:`).
- **Proof of collection photo** when present.
- **Status history timeline**: each entry shows status, note, changed_by name and time.
- **Payment row** if a payment exists: amount GHS and status badge; tap pushes Receipt.
- **Actions**:
  - "Reschedule" (only pending, approved or assigned) pushes the reschedule screen.
  - "Cancel Request" (only pending or approved) opens a confirm dialog with an optional reason, then RPC `cancel_request`.
  - Cancelled requests show no actions.
- **Feedback card** when the status is completed and no feedback exists yet:
  - 5-star rating, comment and Submit, which inserts into `feedback`.
  - After submitting it shows the given rating.
- Realtime subscription on this row.

### 11. Reschedule (`app/resident-screens/request/[id]/reschedule.tsx`)
- The same date strip and slot chips as the form, with the current choice preselected.
- "Confirm New Date" calls RPC `reschedule_request`, then a Snackbar and pop.

### 12. Collection Schedule (`app/resident-screens/schedule.tsx`)
- Pushed from Home "View schedule".
- Month calendar (react-native-calendars) with green dots on dates that have the user's non-cancelled requests.
- Below it: "Upcoming" list of scheduled requests (date block, slot, category, status), each with Reschedule and Cancel buttons following the same rules as Detail.
- Tapping a date filters the list.
- Empty state: "Nothing scheduled" with a Request Collection button.

### 13. Report tab (`app/resident/report.tsx`)
- Segmented control at the top: "New Report" | "My Reports".
- **New Report**
  - Category chips with icons:
    - Illegal Dumping (`trash`)
    - Overflowing Bin (`trash-bin`)
    - Uncollected Waste (`time`)
    - Dirty Area (`sad`)
    - Blocked Drainage (`water`)
    - Other (`alert-circle`)
  - Description.
  - Photo: required for illegal dumping, optional otherwise; uploaded to bucket `report-photos`.
  - Use My Location button with coordinates and an Address/landmark field.
  - Date & time observed: defaults to now, editable with a picker, cannot be in the future.
  - "Submit Report" inserts into `environmental_reports`; the trigger sets the RPT ref.
  - The success state shows the RPT ref and a "Track Report" button.
- **My Reports**: FlashList of report cards with category icon, ref, address, status badge and date. Tap pushes report detail.

### 14. Report Detail (`app/resident-screens/report/[id].tsx`)
- Ref, category, status badge, photo, description, address, observed date.
- Small map snippet with a pin. On web this is a static card with an "Open in Google Maps" link.
- Status history list from `report_status_history`.
- Resolution notes card when resolved.

### 15. Recycling tab (`app/resident/recycling.tsx`)
- Header with a search bar and a Map/List segmented toggle.
- Material filter chips (multi-select): Plastic, Paper, Metal, Glass, Organic, E-Waste.
- **Map view** (react-native-maps)
  - Markers for centers plus a user location dot.
  - Tapping a marker shows a bottom card with name, distance and "Details".
  - On web, `RecyclingMap.web.tsx` renders the list with the note "Map available on mobile", and every card keeps Directions.
- **List view**: center cards showing:
  - name (title 17), address, distance ("2.4 km", Haversine from the device location; hidden if permission is denied);
  - material chips, today's hours, phone;
  - buttons "Directions" (opens `https://www.google.com/maps/dir/?api=1&destination=lat,lng`) and "Call".
- Banner card at the top: "Learn how to sort your waste", pushing Education.
- Tap a card to push center detail.

### 16. Recycling Center Detail (`app/resident-screens/center/[id].tsx`)
- Map snippet, name, address, materials, a full weekly hours table, phone and description.
- Directions and Call buttons.

### 17. Recycling Education (`app/resident-screens/education/index.tsx`) and Guide (`app/resident-screens/education/[category].tsx`)
- Content is static TypeScript data in `constants/education.ts`.
- **Index**: a hero card "Sort it right", then a 2-column grid of 8 guide tiles, each with a tinted colour block and a large icon:
  - Plastic
  - Paper
  - Metal
  - Glass
  - Organic & Composting
  - E-Waste
  - Sanitation Tips
  - Community Cleanliness
- **Guide screen**:
  - header band in the category tint with the icon;
  - "What goes in" and "Keep out" lists with check and cross icons;
  - a 4–6 step "How to prepare" numbered list;
  - a "Did you know" fact card about Ghana (e.g. sachet water bags are recyclable LDPE).

### 18. Payments (`app/resident-screens/payments/index.tsx`)
- **Hero stat card** (deep green): "Outstanding balance" GHS 45.00 (display 32), "3 unpaid charges".
- Info banner (lime tint): "Pay your collector in cash or Mobile Money. Your record updates once WasteWise confirms it."
- Filter chips: All, Unpaid, Pending, Paid, Failed, Refunded.
- List rows: request ref, service description (category, bags), amount, date and status badge. Tap pushes Receipt.
- Empty state: "No charges yet. Charges appear when a request is approved."

### 19. Receipt (`app/resident-screens/payments/[id].tsx`)
- Receipt-style card with a dashed divider:
  - WasteWise logo, receipt no (transaction_reference or a "—" placeholder), request ref, service, amount GHS, method, status, paid_at, customer name.
- Unpaid receipts show an "UNPAID" stamp.
- "Share" button opens the OS share sheet with a text summary.

### 20. Notifications (`app/notifications.tsx`, all roles)
- Header with a "Mark all read" action.
- FlashList rows: type icon in a tinted circle (request: truck, report: megaphone, payment: cash, announcement: bullhorn), title, message (2 lines) and relative time.
- Unread rows: light green background and a dot.
- Tapping marks the row read and pushes the related request detail if `related_request_id` is set and the role is resident; for collectors it pushes job detail.
- Empty state: "You're all caught up".

### 21. Profile tab (`app/resident/profile.tsx`)
- Header band with a large avatar (tap to change; upload to the public `avatars` bucket), name, email, and account type and community chips.
- Stats row: total requests, completed, reports.
- List section rows:
  - Edit Profile
  - Change Password
  - My Requests (switches to the Requests tab)
  - Payments
  - Notification Preferences
  - Recycling Guide
- "Log Out" outlined red button.
- **Edit Profile** (`app/resident-screens/profile-edit.tsx`; also reused by collectors and admins through a shared component): full name, phone, address, community, account type, then Save.
- **Change Password** (`app/change-password.tsx`): new password and confirm, then `updateUser`.
- **Notification Preferences** (`app/resident-screens/notification-prefs.tsx`):
  - switches for Request updates, Report updates, Payment reminders, Announcements;
  - saved to `profiles.notification_prefs` (jsonb);
  - database triggers skip creating notifications for disabled types (announcements are always delivered).

## COLLECTOR

### 22. Collector Home tab (`app/collector/index.tsx`)
- Hero band: "Hello, Kwame", today's date and a bell.
- **Focal stat**: "Today's collections" X of Y completed, with a large progress ring.
- 3 stat cards: Assigned today, Pending (assigned, not started), Completed today.
- "This week" bar of 7 day columns with completed counts.
- "Total completed" all-time number.
- "Next job" card: the next upcoming job (ref, customer, address, slot) with a "Start" button that pushes job detail.
- "Upcoming" list of the next 5 jobs.

### 23. Jobs tab (`app/collector/jobs.tsx`)
- Filter tabs:
  - Pending (status assigned)
  - Active (on_the_way, in_progress, collected)
  - Completed
- Job cards: ref, customer name, phone, category icon, address, scheduled date and slot, instructions preview, status badge. Tap pushes job detail.

### 24. Job Detail (`app/collector-screens/job/[id].tsx`)
- Customer card: name, phone with a Call button.
- Map snippet with a pin and a "Navigate" button that opens Google Maps directions.
- Waste info: category, description, bags, request photo, instructions, schedule.
- Status timeline.
- **Sticky action bar**: shows only the next valid action, from RPC `collector_update_status`:
  - assigned: "Accept Job". This keeps status assigned and adds an "Accepted" history note.
  - assigned and accepted: "Mark On the Way".
  - on_the_way: "Collection Started".
  - in_progress: "Mark Collected". This opens a sheet requiring a proof photo (camera), uploaded to `collection-photos`, plus an optional note.
  - collected: "Mark Completed".
- "Add Note" and "Report Problem" secondary buttons. Both open a dialog with text and call RPC `collector_add_note(request_id, note, is_problem)`. A problem note notifies admins.

### 25. Schedule tab (`app/collector/schedule.tsx`)
- Calendar with dots on dates that have assigned jobs.
- Below it, the jobs for the selected date sorted by slot. Tap pushes job detail.

### 26. History tab (`app/collector/history.tsx`)
- Completed jobs list, newest first, with a date range chip (This week / This month / All).
- Count header "23 collections".
- Tap pushes job detail (read-only).

### 27. Collector Profile tab (`app/collector/profile.tsx`)
- Avatar, name, phone, email.
- Stats: total completed, completed this week, average rating (from feedback).
- Rows: Edit Profile, Change Password, Notifications.
- Log Out.

## ADMIN (designed for web and tablet first, still usable on phone)

### 28. Admin shell (`app/admin/_layout.tsx`)
- Guard: `role==='admin'`.
- At width 900 or more: a persistent left sidebar (240px, deep green, white labels, active item lime-tinted) next to a Stack.
- At width below 900: a Stack whose header has a menu button that opens the sidebar as a react-native-paper Portal drawer sheet.
- Sidebar items:
  1. Dashboard
  2. Users
  3. Waste Collectors
  4. Collection Requests
  5. Environmental Reports
  6. Recycling Centers
  7. Payments
  8. Analytics
  9. Notifications (announcements)
  10. Settings

### 29. Admin Dashboard (`app/admin/index.tsx`)
- Grid of stat cards (responsive: 2, 3 or 5 columns) from RPC `admin_overview()`:
  - Total users, Collectors, Total requests, Pending, Active, Completed, Cancelled, Env. reports
  - Total paid GHS, Outstanding GHS
- "Recent activity" list: the latest 15 rows from `collection_status_history` and `report_status_history`, with ref, status change, who and time. Tap pushes the matching detail screen.
- Quick-action buttons: "Pending requests" (requests list filtered to pending), "New reports", "Send announcement".

### 30. Users (`app/admin/users/index.tsx`) and User Detail (`app/admin/users/[id].tsx`)
- **List**
  - Search by name, email or phone.
  - Filters: role (resident/collector/admin), community, status (active/suspended).
  - Table-like rows: name, email, community, role chip, status chip.
- **Detail**
  - Profile fields, editable (name, phone, address, community, account type).
  - Their request count and recent requests.
  - Actions: "Suspend" or "Activate" (confirm dialog) and "Make Collector" for residents. Role changes go through RPC `admin_set_role`.

### 31. Collectors (`app/admin/collectors/index.tsx`) and Collector Detail (`app/admin/collectors/[id].tsx`)
- **List** with performance columns: assigned open, completed total, completed this month, average rating, active status.
- **"Add Collector" button**: a dialog to search existing users by email, then "Promote to collector".
  - Collectors create a normal account first, since creating auth users needs the service key, which never ships in the app.
- **Detail**
  - Editable profile fields.
  - Stats.
  - Assigned open tasks list and completed list (tap pushes request detail).
  - Activate/Deactivate toggle.
  - "Remove collector role" (back to resident; only when no open jobs).

### 32. Collection Requests (`app/admin/requests/index.tsx`) and Detail (`app/admin/requests/[id].tsx`)
- **List**
  - Search by reference.
  - Filters: status (multi), waste category, community, date range on scheduled date.
  - Rows: ref, customer, category, community, scheduled date, collector or "Unassigned", status badge.
- **Detail**
  - All request fields, photos (request and proof), map snippet, customer info and the full status history.
  - Payment row with amount and status.
  - Feedback, if given.
  - Actions by status, via RPCs:
    - pending: Approve (optional estimated time) / Reject (reason required).
    - approved: "Assign Collector" picker listing active collectors with their open job counts.
    - assigned: reassign is allowed.
    - pending, approved or assigned: "Change Schedule" with the date and slot picker (calls `admin_reschedule_request`).
    - any non-final status: admin may also cancel.

### 33. Environmental Reports (`app/admin/reports/index.tsx`) and Detail (`app/admin/reports/[id].tsx`)
- **List**: filters by status, category and community; rows show ref, category, reporter, community, date and status.
- **Detail**
  - Photo viewer (full screen), map snippet with an "Open in Maps" link, description and reporter contact.
  - "Assign personnel" picker (active collectors).
  - Status selector: submitted, under_review, assigned, in_progress, resolved, rejected.
  - Resolution notes (required when resolved or rejected).
  - Save calls RPC `admin_update_report`.
  - Report status history.

### 34. Recycling Centers (`app/admin/centers/index.tsx`) and Center Form (`app/admin/centers/edit.tsx?id=`)
- **List** with Edit and Delete (confirm) buttons and an "Add Center" button.
- **Form** fields:
  - name, address, community
  - latitude, longitude, with a "Use my location" helper and validation
  - accepted materials multi-select chips
  - opening hours (7 rows Mon–Sun with open/close text, or a Closed toggle)
  - phone, email, description
- Save inserts or updates.

### 35. Payments (`app/admin/payments/index.tsx`)
- Summary cards: Total paid, Outstanding, Pending, Refunded (GHS).
- Filters: status, method, date range. Search by ref.
- Rows: transaction ref, customer, request ref, amount, method, status, date.
- Row action "Record Payment" for unpaid or pending rows:
  - dialog with method (Mobile Money / Cash / Card), transaction reference (required for Mobile Money);
  - calls RPC `admin_record_payment`, which sets the status to paid and paid_at to now and notifies the user.
- Other row actions: "Mark Failed" and "Refund" (paid only), via `admin_set_payment_status`.
- "Export CSV" downloads the filtered list on web and shares it on mobile.

### 36. Analytics (`app/admin/analytics.tsx`)
- Date range filter: presets for 30 days, 90 days and This year, plus a custom range.
- Data from RPC `admin_analytics(from_date, to_date)`.
- Charts (react-native-gifted-charts):
  - Bar: requests by month.
  - Pie: completed waste by category, with a legend.
  - Line: completion rate % by month.
  - Bar: requests by community.
  - Bar: environmental reports by category.
- Tables:
  - Collector performance: name, assigned, completed, completion %, average rating.
  - Payment summary: paid, outstanding and refunded totals by method.
- Recycling activity: completed bags by recyclable category (plastic, paper, metal, glass, e-waste).

### 37. Announcements (`app/admin/announcements.tsx`)
- Compose card: title, message, and an audience segmented control: All users / Residents / Collectors.
- "Send" calls RPC `send_announcement`, which creates a notification per target user and an `announcements` row.
- Below it: the sent announcements history (title, audience, recipients count, date).

### 38. Admin Settings (`app/admin/settings.tsx`)
- Admin profile (Edit Profile and Change Password rows), app version and Log Out.

</screens>

<navigation>

## File structure (expo-router, no parenthesised folders)
```
app/_layout.tsx            Providers (Paper theme, fonts, Auth, Onboarding, Notifications) + root <Stack screenOptions={{headerShown:false}}>; shows <Splash/> while fonts/auth loading
app/index.tsx              State router: !onboarded → <Redirect /onboarding>; !session → <Redirect /auth/login>; profile.is_active=false → <Redirect /suspended>; role resident → /resident, collector → /collector, admin → /admin
app/onboarding.tsx
app/suspended.tsx
app/notifications.tsx      (guard: session required, else <Redirect href="/auth/login"/>)
app/change-password.tsx    (guard: session)
app/auth/_layout.tsx       if isLoading <Splash/>; if session && !recoveryMode → <Redirect href="/"/>; else <Stack/>
app/auth/login.tsx, register.tsx, forgot-password.tsx, reset-password.tsx
app/resident/_layout.tsx   guard (loading→Splash; !session→/auth/login; inactive→/suspended; role≠resident→/) → <Tabs> with EXACTLY 5: index, requests, report, recycling, profile
app/resident/index.tsx, requests.tsx, report.tsx, recycling.tsx, profile.tsx
app/resident-screens/_layout.tsx   same resident guard → <Stack> with headers
app/resident-screens/request/new.tsx
app/resident-screens/request/[id]/index.tsx
app/resident-screens/request/[id]/reschedule.tsx
app/resident-screens/schedule.tsx
app/resident-screens/report/[id].tsx
app/resident-screens/center/[id].tsx
app/resident-screens/education/index.tsx
app/resident-screens/education/[category].tsx
app/resident-screens/payments/index.tsx
app/resident-screens/payments/[id].tsx
app/resident-screens/profile-edit.tsx
app/resident-screens/notification-prefs.tsx
app/collector/_layout.tsx  guard role collector → <Tabs> with EXACTLY 5: index, jobs, schedule, history, profile
app/collector/index.tsx, jobs.tsx, schedule.tsx, history.tsx, profile.tsx
app/collector-screens/_layout.tsx  collector guard → <Stack>
app/collector-screens/job/[id].tsx
app/collector-screens/profile-edit.tsx
app/admin/_layout.tsx      guard role admin → sidebar + <Stack>
app/admin/index.tsx, analytics.tsx, announcements.tsx, settings.tsx, profile-edit.tsx
app/admin/users/index.tsx, users/[id].tsx
app/admin/collectors/index.tsx, collectors/[id].tsx
app/admin/requests/index.tsx, requests/[id].tsx
app/admin/reports/index.tsx, reports/[id].tsx
app/admin/centers/index.tsx, centers/edit.tsx
app/admin/payments/index.tsx
```
- `app/admin/_layout.tsx` returns a Stack (not Tabs), so its child folders are fine.
- Edit Profile is one shared component, `components/ProfileForm.tsx`, mounted by each role's `profile-edit.tsx`.

## Flows
- **First launch**: Splash, then onboarding.
  - Skip or Get Started sets the onboarding flag.
  - The root index re-renders and the login screen appears.
- **Unauthenticated stack**: login ⇄ register / forgot-password (push and pop, slide from the right).
- **Login or registration success**
  - AuthProvider receives the session and loads the profile.
  - The auth layout's guard re-renders and its `<Redirect href="/">` hands control to the root index.
  - The role-matching group (resident tabs, collector tabs or admin shell) mounts.
  - No auth screen navigates by itself.
- **Logout** (Profile/Settings button): `signOut()` clears the session. The protected layout's guard renders `<Redirect href="/auth/login">`, so the protected group unmounts and login is shown.
- **Password reset**
  - The email link opens `/auth/reset-password` with a recovery session; the auth layout lets it through while `recoveryMode` is true.
  - After the update, signOut runs and the login form shows.
- **Suspension**: if the admin suspends a signed-in user, `profile.is_active=false` on the next profile refresh (app foreground or Realtime on the own profile row). The guard shows the Suspended screen.
- **Resident event navigation**
  - Tab switches are fades.
  - Push screens slide from the right; the back arrow pops.
  - Tap a request card: push request detail.
  - Tap Request Collection: push the form. Submitting shows the success state; Track Request replaces the form with the detail.
  - Tap the bell: push Notifications.
  - Home tile "Report Problem": `router.navigate('/resident/report')`.
- **Collector**: tabs, plus job detail pushed from Home, Jobs, Schedule, History or Notifications.
- **Admin**: sidebar items replace the current stack root (`router.replace`); list rows push their detail screen; the back arrow pops.
- **Deep links**: scheme `wastewise` in app.json. On web the reset link uses the site URL.

</navigation>

<design_direction>

## Audience and moment
- Residents in Tarkwa, Prestea, Takoradi and Accra book pickups and report dumping, often outdoors, on mid-range Android phones in bright sun.
- Collectors use it on the job, one-handed.
- Admins use it at a desk on web.
- Feeling: clean, trustworthy, civic and optimistic. It should feel like a reliable public service, not a toy.

## First screen
- **Resident Home on a 360x640 phone**:
  - the hero band (about 140px) with the greeting and bell;
  - the overlapping active-request card, the largest element, with ref and status;
  - the 2 summary cards;
  - the 2x2 quick-action grid in the lower half within thumb reach.
  - The tip and upcoming cards sit below the fold.
- **Collector**: the today progress ring and the Next job "Start" button.
- **Admin**: the stat grid.

## First-run content
- A new resident sees the inviting "No pickups booked" focal card with Request Collection, the summary cards at 0, the quick actions, the tip of the day and the education banner.
- The Recycling tab already shows the 5 seeded centers.
- Education is fully static content.
- Charts with no data show a ghost bar outline with "No data for this range".

## References
- **Grab / Bolt**: request-and-track stepper clarity and status badges.
- **Google Maps place cards**: center cards with distance, hours and directions.
- **Stripe Dashboard**: the admin stat grid and tables, with dense but airy hairline tables.

## Appearance
- Light. app.json `userInterfaceStyle: "light"`.

## Palette (user-specified)
| Role | Hex |
|---|---|
| primary | #1B5E20 |
| secondary | #2E7D32 |
| accent | #8BC34A (used for fills, rings and checks, never for text on white) |
| background | #F5F5F5 |
| surface | #FFFFFF |
| text | #212121 |
| textSecondary | #616161 |
| tint | #E8F5E9 |
| limeTint | #F1F8E9 |
| border | #E0E0E0 |
| error | #C62828 |
| warning | #EF6C00 |
| info | #1565C0 |

**Status badge colours** (tinted background, dark text of the same hue):
| Status | Colour |
|---|---|
| pending | grey #757575 |
| approved | blue #1565C0 |
| assigned | indigo #3949AB |
| on_the_way | orange #EF6C00 |
| in_progress | amber #F9A825 (with dark text) |
| collected | teal #00897B |
| completed | green #2E7D32 |
| cancelled | #9E9E9E |
| rejected | #C62828 |

- Payment statuses: unpaid red, pending amber, paid green, failed dark red, refunded blue.

## Typography
- Display and titles: Manrope (`@expo-google-fonts/manrope`, 700/800).
- Body: Inter (400/500/600).
- Scale:
  - display 32/38 800
  - title 22/28 700
  - subtitle 17/24 600
  - body 15/22 400
  - caption 12/16 500
- Reference numbers use Inter 600 with letter-spacing 0.5.
- A GHS amount at display 32 fits 360px ("GHS 12,450.00").

## Shape and depth
- Cards: radius 16, white, shadow (elevation 2; iOS opacity 0.06, radius 8, y 2).
- Chips: radius 20. Buttons: radius 12.
- Hero bands: radius 24 at the bottom.
- Admin tables: hairline #E0E0E0 dividers, no shadows on rows.
- One consistent language throughout.

## Imagery
- No photos except user-uploaded waste, report and proof photos and avatars.
- Onboarding and empty states use large Ionicons and MaterialCommunityIcons compositions inside tinted concentric circles.
- Never emoji.
- The logo is a leaf icon in a recycle ring, drawn with icons.

## Components
- **Primary button**: #1B5E20 fill, white Inter 600 16, height 52, press opacity and scale 0.98.
- **Secondary button**: outlined 1.5px #2E7D32 with green text.
- **Destructive button**: outlined #C62828.
- **List rows**: 64px high, a leading tinted icon circle (40px) and a trailing chevron.
- **Text inputs**: react-native-paper `mode="outlined"`, radius 12, active outline #2E7D32. The password eye uses `TextInput.Icon` inside the field. Error text sits below.
- **Chips**: selected #1B5E20 fill with white text; unselected white with a border.
- **Stepper**: 28px circles connected by a 2px line.

## Motion
- 250ms screen slides.
- Card press scale.
- The current-step pulse.
- Light haptics on submit success, status change and photo captured (none on web).
- `AccessibilityInfo.isReduceMotionEnabled` disables the pulse.

## Accessibility
- Text contrast is at least 4.5:1; lime is never used for text.
- Touch targets are at least 44pt.
- Every icon button has an `accessibilityLabel`.

## Theme file
- `constants/theme.ts` exports colors, statusColors, fonts, typeScale, spacing (8pt: 4, 8, 16, 24, 32), radii and shadows.
- It also exports the Paper MD3 theme override.
- Every screen uses it, with no inline hex values.

</design_direction>