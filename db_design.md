# WasteWise — Supabase database (SETUP.md content)

## App config (no .env)
- `lib/config.ts`:
  - `export const SUPABASE_URL = 'https://YOUR-PROJECT.supabase.co'`
  - `export const SUPABASE_ANON_KEY = 'YOUR-ANON-PUBLIC-KEY'`
- SETUP.md step 1: paste your project's values here (Settings → API).
- The service_role key is never used in the app.

## Supabase dashboard setup steps (in SETUP.md)
1. Run the schema SQL, then the RLS SQL, then the functions SQL, then the storage SQL, then the seed SQL in the SQL Editor.
2. Authentication → URL Configuration:
   - **Site URL**: the app's public https page. The default `http://localhost:3000` would make every email link open localhost.
   - **Redirect URLs**: add `wastewise://**`, `exp://**` (Expo Go testing) and the https web URL with `/**`.
3. Authentication → Providers → Email: enabled. For demos you may turn off "Confirm email"; the app handles both cases.
4. Database → Replication: enable Realtime for `waste_collection_requests`, `notifications` and `profiles`.
5. Create the first admin: sign up in the app, then run `update profiles set role='admin' where email='you@example.com';`. There is no seeded admin.

## Enums
- `user_role`: resident, collector, admin
- `account_type`: household, business
- `community`: Tarkwa, Prestea, Takoradi, Accra, Sekondi, Bogoso
- `waste_category`: plastic, paper, metal, glass, organic, general, e_waste, mixed
- `time_slot`: morning, midday, afternoon (07–10, 10–13, 13–16)
- `request_status`: pending, approved, assigned, on_the_way, in_progress, collected, completed, cancelled, rejected
- `report_category`: illegal_dumping, overflowing_bin, uncollected_waste, dirty_area, blocked_drainage, other
- `report_status`: submitted, under_review, assigned, in_progress, resolved, rejected
- `payment_status`: unpaid, pending, paid, failed, refunded
- `payment_method`: mobile_money, cash, card
- `notification_type`: request, report, payment, announcement

## Tables

### profiles
One row per auth user, created by trigger `handle_new_user`.
| Field | Type | Constraints |
|---|---|---|
| id | uuid | PK, FK auth.users(id) ON DELETE CASCADE |
| full_name | text | not null, length 2–100 |
| email | text | not null, unique |
| phone | text | not null, unique, check `^(\+233\|0)[0-9]{9}$` |
| address | text | not null |
| community | community | not null |
| account_type | account_type | not null default 'household' |
| role | user_role | not null default 'resident' |
| is_active | boolean | not null default true |
| avatar_url | text | null (public URL in the `avatars` bucket) |
| notification_prefs | jsonb | not null default `{"request":true,"report":true,"payment":true}` |
| created_at, updated_at | timestamptz | default now() |

Indexes: (role), (community).

### waste_collection_requests
| Field | Type | Constraints |
|---|---|---|
| id | uuid | PK default gen_random_uuid() |
| request_reference | text | unique not null; set by trigger `WW-YYYY-NNNNN` |
| user_id | uuid | FK profiles ON DELETE CASCADE, not null |
| collector_id | uuid | FK profiles ON DELETE SET NULL, null |
| waste_category | waste_category | not null |
| waste_description | text | not null, max 1000 |
| quantity | int | not null, check 1–50 (bags) |
| address | text | not null |
| community | community | not null (defaults from the profile in the insert trigger if null) |
| latitude | numeric(9,6) | null, check -90..90 |
| longitude | numeric(9,6) | null, check -180..180 |
| preferred_date | date | not null |
| preferred_time_slot | time_slot | not null |
| estimated_time | text | null (set by admin, e.g. "around 8:30 AM") |
| additional_instructions | text | null |
| photo_path | text | null (`request-photos` bucket path) |
| collection_photo_path | text | null (`collection-photos` path; required before collected) |
| status | request_status | not null default 'pending' |
| accepted_at | timestamptz | null (set when the collector accepts) |
| rejection_reason | text | null |
| cancellation_reason | text | null |
| completed_at | timestamptz | null |
| created_at, updated_at | timestamptz | default now() |

Indexes: (user_id), (collector_id, status), (status), (preferred_date, community, preferred_time_slot).

### collection_status_history
| Field | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| request_id | uuid | FK requests ON DELETE CASCADE, not null |
| status | request_status | not null |
| note | text | null |
| is_problem | boolean | default false |
| changed_by | uuid | FK profiles ON DELETE SET NULL |
| created_at | timestamptz | default now() |

Index: (request_id, created_at).

### environmental_reports
| Field | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| report_reference | text | unique, set by trigger `RPT-YYYY-NNNNN` |
| user_id | uuid | FK profiles CASCADE, not null |
| category | report_category | not null |
| description | text | not null |
| photo_path | text | null (`report-photos`); check not null when category = illegal_dumping |
| latitude, longitude | numeric(9,6) | null, range checks |
| address | text | not null (address or landmark) |
| community | community | not null |
| observed_at | timestamptz | not null, check <= now() + interval '5 min' |
| status | report_status | default 'submitted' |
| assigned_to | uuid | FK profiles SET NULL |
| resolution_notes | text | null |
| resolved_at | timestamptz | null |
| created_at, updated_at | timestamptz | |

Indexes: (user_id), (status), (category).

### report_status_history
| Field | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| report_id | uuid | FK CASCADE |
| status | report_status | |
| note | text | null |
| changed_by | uuid | FK profiles SET NULL |
| created_at | timestamptz | |

### recycling_centers
| Field | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| name | text | not null |
| address | text | not null |
| community | community | not null |
| latitude | numeric(9,6) | not null, range check |
| longitude | numeric(9,6) | not null, range check |
| accepted_materials | text[] | not null, each in (plastic, paper, metal, glass, organic, e_waste) |
| opening_hours | jsonb | not null; shape `{"mon":{"open":"08:00","close":"17:00"}\|null, ... "sun":null}` |
| phone | text | null |
| email | text | null |
| description | text | null |
| created_at, updated_at | timestamptz | |

### payments
| Field | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| user_id | uuid | FK profiles CASCADE |
| request_id | uuid | FK requests CASCADE, unique |
| amount | numeric(10,2) | not null, check > 0 (GHS) |
| currency | text | default 'GHS' |
| payment_method | payment_method | null until recorded |
| transaction_reference | text | unique null |
| payment_status | payment_status | default 'unpaid' |
| paid_at | timestamptz | null |
| created_at, updated_at | timestamptz | |

Indexes: (user_id), (payment_status).

### notifications
| Field | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| user_id | uuid | FK profiles CASCADE |
| title | text | not null |
| message | text | not null |
| notification_type | notification_type | not null |
| is_read | boolean | default false |
| related_request_id | uuid | FK requests SET NULL |
| related_report_id | uuid | FK reports SET NULL |
| created_at | timestamptz | |

Index: (user_id, is_read, created_at desc).

### feedback
| Field | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| user_id | uuid | FK profiles CASCADE |
| request_id | uuid | FK requests CASCADE, unique |
| rating | int | check 1–5 |
| comment | text | null |
| created_at | timestamptz | |

### announcements
| Field | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| title | text | |
| message | text | |
| audience | text | check in ('all', 'resident', 'collector') |
| recipients_count | int | |
| created_by | uuid | FK profiles SET NULL |
| created_at | timestamptz | |

### reference_counters
| Field | Type | Constraints |
|---|---|---|
| kind | text | 'WW' or 'RPT' |
| year | int | |
| last_value | int | |

PK (kind, year). Used by `next_reference(kind)` with `insert ... on conflict do update ... returning`, which keeps references concurrency-safe.

## Helper functions
- `is_admin()` and `current_role()`: SECURITY DEFINER, stable, read `profiles.role` for `auth.uid()`.
- `next_reference(kind text) returns text`: formats `kind || '-' || year || '-' || lpad(n, 5, '0')`.
- `notify(user_id, type, title, message, req_id, rpt_id)`:
  - inserts a notification unless `notification_prefs->>type = 'false'`;
  - announcements are always inserted.

## Triggers
- **handle_new_user** (after insert on auth.users): creates the profile from `raw_user_meta_data` (full_name, phone, address, community, account_type) with role 'resident'.
- **profiles_protect** (before update): non-admins cannot change role, is_active or email.
- **requests_before_insert**
  - Sets request_reference = next_reference('WW'), status 'pending' and community from the profile.
  - Validates preferred_date: between tomorrow and today+30, not Sunday.
  - Validates the slot is not full: fewer than 10 non-cancelled/rejected requests for the same community, date and slot.
- **requests_after_insert**
  - Inserts history (pending, "Request submitted").
  - Notifies the owner ("Request submitted").
  - Notifies every admin ("New collection request WW-…").
- **requests_status_change** (after update when status changed)
  - Inserts collection_status_history with changed_by = auth.uid() and note from `current_setting('ww.note', true)`.
  - Notifies the owner with a status-specific title: Approved, Collector assigned, Collector on the way, Collection in progress, Collected, Completed, Cancelled, Rejected.
  - When status becomes 'approved' and no payment exists: inserts a payment of amount = quantity × rate, status unpaid.
    - Rates: GHS 15 for general, organic, plastic, paper, glass and metal; 25 for mixed; 30 for e_waste.
    - Also notifies the owner ("Payment due").
  - When status becomes 'assigned': also notifies the collector ("New job assigned").
- **reports_before_insert**: sets report_reference = next_reference('RPT') and status 'submitted'.
- **reports_after_insert**: history row, a "Report received" notification to the owner, and a notification to admins.
- **reports_status_change**
  - History row.
  - Notifies the owner ("Report resolved" when resolved).
  - Notifies assigned_to when it changes.
- **updated_at** triggers on all tables that have the column.

## RPC functions
All are SECURITY DEFINER with role checks. They raise exceptions with readable messages that the app shows.

| Function | Caller | Behaviour |
|---|---|---|
| `consume_phone_login_rate_limit(p_phone_hash text, p_ip_hash text) returns boolean` | service_role only, called by the `phone-password-sign-in` Edge Function | Enforces per-phone and per-IP rate limits using keyed hashes; does not expose profile emails |
| `get_slot_availability(p_community community, p_from date, p_to date) returns table(date date, slot time_slot, booked int, available boolean)` | authenticated | Sundays are unavailable; capacity 10 |
| `cancel_request(p_request_id uuid, p_reason text)` | owner (status pending or approved) or admin (any non-final) | Sets cancelled and cancellation_reason. Cancelled is final: every RPC and the update policy reject changes to cancelled, completed or rejected rows |
| `reschedule_request(p_request_id uuid, p_date date, p_slot time_slot)` | owner while pending, approved or assigned | Validates date and capacity, updates, inserts a history note "Rescheduled to …" and notifies the owner and the collector ("Collection rescheduled") |
| `admin_reschedule_request(p_request_id, p_date, p_slot)` | admin | Same validation and notifications |
| `admin_approve_request(p_request_id uuid, p_estimated_time text)` | admin | pending → approved |
| `admin_reject_request(p_request_id uuid, p_reason text)` | admin | pending → rejected; reason required |
| `admin_assign_collector(p_request_id uuid, p_collector_id uuid)` | admin | The collector must have role collector and be active. Allowed from approved or assigned; sets status assigned and clears accepted_at |
| `collector_update_status(p_request_id uuid, p_action text, p_photo_path text default null, p_note text default null)` | the assigned collector only | See transitions below |
| `collector_add_note(p_request_id uuid, p_note text, p_is_problem boolean)` | the assigned collector | History row at the current status with the note and is_problem. If is_problem, notifies admins ("Problem reported on WW-…") |
| `admin_set_role(p_user_id uuid, p_role user_role)` | admin | Cannot demote a collector with open jobs or demote yourself |
| `admin_set_active(p_user_id uuid, p_active boolean)` | admin | Activates or suspends an account |
| `admin_update_report(p_report_id uuid, p_status report_status, p_assigned_to uuid, p_notes text)` | admin | Notes required for resolved or rejected; sets resolved_at |
| `collector_update_report(p_report_id uuid, p_status report_status, p_notes text)` | the collector assigned to the report | assigned → in_progress → resolved. Notes required for resolved; notifies the owner and admins |
| `admin_record_payment(p_payment_id uuid, p_method payment_method, p_reference text)` | admin | unpaid or pending → paid with paid_at now. Reference required for mobile_money; auto `CASH-YYYYMMDD-xxxx` if null. Notifies the owner ("Payment confirmed") |
| `settle_online_payment(p_reference text, p_succeeded boolean, p_amount_minor bigint, p_currency text) returns text` | service_role only, called by the Paystack Edge Functions | Marks the charge paid once, or flags the attempt `needs_refund` and notifies admins. Attempts are stored in `payment_attempts` (admin read only) |
| `admin_set_payment_status(p_payment_id uuid, p_status payment_status)` | admin | Allows pending, failed and refunded (refunded only from paid) |
| `send_announcement(p_title text, p_message text, p_audience text) returns int` | admin | Inserts the announcement and notifications for active matching users; returns the recipient count |
| `admin_overview() returns jsonb` | admin | `{total_users, total_collectors, total_requests, pending, active, completed, cancelled, reports, total_paid, outstanding, recent_activity: [{kind:'request'\|'report', id, reference, status, actor_name, created_at}] (15)}` |
| `admin_analytics(p_from date, p_to date) returns jsonb` | admin | See shape below |
| `collector_stats() returns jsonb` | collector | `{assigned_today, pending, completed_today, total_completed, completed_week, week_by_day: [{date, count}], avg_rating}` |
| `admin_collector_stats() returns table(collector_id, full_name, phone, is_active, open_jobs, completed_total, completed_month, avg_rating)` | admin | Collector list and performance |

**`collector_update_status` transitions** (`p_action`):
- 'accept': status assigned, sets accepted_at, history note "Accepted".
- 'on_the_way': requires accepted_at.
- 'start': on_the_way → in_progress.
- 'collected': in_progress → collected. Requires p_photo_path and stores it in collection_photo_path; raises 'Proof photo required' otherwise.
- 'complete': collected → completed, sets completed_at.
- The note is passed through `set_config('ww.note', p_note, true)` before the update.

**`admin_analytics` shape**:
```
{
  requests_by_month: [{month, count}],
  waste_by_category: [{category, count, bags}],
  completion_rate_by_month: [{month, rate}],
  by_community: [{community, count}],
  reports_by_category: [{category, count}],
  collector_performance: [{collector_id, full_name, assigned, completed, completion_rate, avg_rating}],
  payment_summary: [{method, paid_total, count}],
  outstanding_total,
  refunded_total,
  recycling_activity: [{category, bags}]
}
```
- Recycling activity covers completed recyclable categories only.

## Row Level Security
RLS is enabled on every table.

### profiles
- select: `id = auth.uid()` OR `is_admin()` OR (the caller is a collector and the profile is the owner of a request assigned to them) OR (the profile is the collector assigned to the caller's request).
- update: own row (the protect trigger guards privileged columns) OR admin.
- No insert or delete from clients.

### waste_collection_requests
- select: `user_id = auth.uid()` OR `collector_id = auth.uid()` OR `is_admin()`.
- insert: resident with `user_id = auth.uid()` and `is_active`.
- update: admin only. Residents and collectors change requests only through the RPCs.
- delete: none.

### collection_status_history
- select if the parent request is visible to the caller (same rule).
- Insert only through triggers and RPCs (definer).

### environmental_reports
- select: owner, `assigned_to = auth.uid()` or admin.
- insert: owner = auth.uid().
- update: admin only (via the RPC).

### report_status_history
- select if the parent report is visible.

### recycling_centers
- select: everyone authenticated.
- insert, update, delete: admin.

### payments
- select: owner or admin.
- Writes only through triggers and RPCs.

### notifications
- select: own.
- update: own, only `is_read` (column-level grant `update(is_read)`).
- Inserts come from the definer functions.

### feedback
- select: owner, admin, or the collector assigned to the request.
- insert: owner, only when the request status is completed and owned by the caller.

### announcements
- select and insert: admin (insert via the RPC).

### reference_counters
- No client access.

## Storage buckets
| Bucket | Access | Policies |
|---|---|---|
| `request-photos` | private | insert: path prefix `auth.uid()/`. select: owner, admin, or the collector assigned to a request whose photo_path matches |
| `report-photos` | private | insert: own prefix. select: owner, admin, or the collector assigned to the report |
| `collection-photos` | private | insert: collector own prefix. select: admin, the uploading collector, or the request owner |
| `avatars` | public read | insert and update: own prefix only |

- Limits: 5 MB, image/jpeg and image/png only (bucket config).
- Private files are displayed with `createSignedUrl(path, 3600)`.

## Client data access (frontend `services/*.ts`)
- **Resident requests**
  - `from('waste_collection_requests').select('*, collector:profiles!collector_id(full_name, phone, avatar_url), payment:payments(id, amount, payment_status), feedback(rating, comment)')`
  - History: `from('collection_status_history').select('*, changed_by_profile:profiles!changed_by(full_name)').eq('request_id', id).order('created_at')`
- **Collector jobs**: the same select plus `customer:profiles!user_id(full_name, phone)`, with `.eq('collector_id', uid)`.
- **Reports**: `from('environmental_reports').select('*, reporter:profiles!user_id(full_name, phone), assignee:profiles!assigned_to(full_name)')`
- **Centers**: `from('recycling_centers').select('*')`. Search and material filters run client-side; there are only a few rows.
- **Notifications**: `from('notifications').select('*').eq('user_id', uid).order('created_at', {ascending:false}).limit(100)`
  - Unread count: `select('id', {count:'exact', head:true}).eq('is_read', false)`
  - Mark all read: `update({is_read:true}).eq('user_id', uid).eq('is_read', false)`
- **Admin lists** use `.range()` pagination (50 per page) with `ilike` search on reference, full_name and email.

## Seed data (SETUP.md seed SQL)
- All demo rows are clearly marked with a `-- DEMO DATA` header.
- Demo users are inserted into auth.users with `crypt('WasteWise123!', gen_salt('bf'))` and email_confirmed_at now(); the trigger creates their profiles.
- **10 residents** with realistic Ghanaian names, emails `@demo.wastewise.gh` and +233 phones, across Tarkwa, Prestea, Takoradi and Accra:
  - Ama Mensah — Tarkwa, Cyanide Road
  - Kwabena Owusu — Prestea, Himan
  - Efua Asante — Takoradi, Market Circle
  - Kofi Boateng — Accra, East Legon
  - Abena Darko
  - Yaw Agyeman
  - Akosua Frimpong
  - Kwame Appiah
  - Adwoa Ofori (business account)
  - Nana Yeboah
- **5 collectors**, role set by the seed UPDATE: Kojo Antwi, Yaw Mensah, Kwesi Arthur, Fiifi Quansah, Esi Bonsu.
- **20 collection requests** covering every status (3 pending, 3 approved, 3 assigned, 2 on_the_way, 2 in_progress, 1 collected, 4 completed, 1 cancelled, 1 rejected).
  - References are set by the trigger.
  - History rows run through the trigger by staged updates; completed rows carry collection_photo_path null for demo.
- **10 environmental reports** across categories and statuses.
- **5 recycling centers**, each with coordinates, materials and hours:
  - Tarkwa Municipal Recycling Point
  - Prestea Community Collection Hub
  - Takoradi Plastic Recovery Centre
  - Accra Kpone Recycling Depot
  - Sekondi E-Waste Drop-off
- **10 payments** (paid, unpaid, pending mix), linked to approved-or-later requests and adjusted from the trigger-created rows.
- **20 notifications**.
- **3 feedback rows** on completed requests.
- No admin is seeded; see setup step 5.