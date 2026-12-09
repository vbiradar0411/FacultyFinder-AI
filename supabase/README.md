# Database schema

The canonical schema and row-level security policies are in
[`migrations/20261209100000_initial_faculty_schema.sql`](./migrations/20261209100000_initial_faculty_schema.sql).
Apply it to a Supabase project using the Supabase CLI migration workflow.

## Tables

| Table | Columns and purpose |
| --- | --- |
| `profiles` | `id` (auth user ID), `full_name`, `role` (`student`, `faculty`, `admin`), `created_at`, `updated_at`. A trigger creates a student profile after signup. Roles are assigned only by a trusted server. |
| `departments` | `id`, unique `name`, unique URL-safe `slug`, `created_at`. |
| `faculty_profiles` | `id` (profile ID), `department_id`, `title`, optional `bio`, `office_location`, `website_url`, `is_accepting_students`, `is_verified` (admin-controlled; defaults to false), `created_at`, `updated_at`. |
| `faculty_expertise` | `id`, `faculty_profile_id`, `expertise`, `created_at`. Expertise is unique per faculty, case-insensitively. |
| `faculty_availability` | `id`, `faculty_profile_id`, `day_of_week` (0=Sunday through 6=Saturday), `starts_at`, `ends_at`, `meeting_type` (`in_person`, `virtual`, `either`), optional `room_id` and `location`, `created_at`, `updated_at`. Times are recurring local wall-clock times; timezone and date-specific exceptions are not modeled. |
| `campus_buildings` | `id`, `name`, case-insensitively unique `code`, optional `address`, `created_at`. |
| `campus_rooms` | `id`, `building_id`, `room_number`, optional positive `capacity`, `created_at`. Room numbers are unique within a building. |
| `student_saved_faculty` | `student_profile_id`, `faculty_profile_id`, `created_at`. The two profile IDs form the primary key. |
| `faculty_reports` | `id`, `reporter_profile_id`, `reported_faculty_profile_id`, `reason`, optional `details`, `status` (`open`, `under_review`, `resolved`, `dismissed`), optional `reviewed_by_profile_id`, `created_at`, `updated_at`. New reports must be open and unreviewed. |
| `student_queries` | `id`, `student_profile_id`, `question`, `answer`, `matched_faculty_ids`, `created_at`. Students can read and create only their own query history. |

Foreign keys cascade when the owning profile or faculty profile is deleted.
Deleting a department referenced by faculty is restricted; deleting a building
cascades to its rooms, and deleting a room clears the availability room link.
Required-field checks, length bounds, URL format, time/day ranges, and positive
room capacity are enforced in PostgreSQL.

## Access rules

RLS is enabled on every table. Anonymous access is revoked. Authenticated users
can read directory profiles, departments, faculty profiles, expertise,
availability, buildings, and rooms. Users can update their own profile but
cannot change their role. Faculty can manage their own faculty profile,
expertise, and availability. Students can manage only their own saved-faculty
rows. A signed-in user can create a report for themselves and read their own
reports; only admins can review reports. Department and campus directory writes
are reserved for the trusted `service_role`.

The initial migration does not create faculty or admin accounts or add
departments/buildings; provision those through trusted server-side operations.
The follow-up migration adds admin-only faculty verification and campus write
policies. The search/query migration adds a verified-faculty search function
and student query history.
The presence migration stores expiring live status and GPS; the follow-up
presence permissions migration prevents authenticated clients from selecting
precise latitude/longitude columns directly.

## Authentication setup

The application uses Supabase email/password auth with server-managed cookies.
Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` for the
application. The `SUPABASE_SERVICE_ROLE_KEY` is used only by the server-side
admin role-management route; never expose it to browser code.
`GEMINI_API_KEY` is used server-side for student question responses;
`GEMINI_MODEL` is optional and defaults to `gemini-2.5-flash`.

Configure Supabase Auth's site URL and redirect allowlist to include
`http://localhost:3000/auth/callback` during local development and the matching
`/auth/callback` URL for each deployed environment. Email/password signup
creates a student profile; the submitted role is not trusted. Admins can
assign `student`, `faculty`, or `admin` roles through the protected role route.

The first admin must be bootstrapped by a trusted operator after that user has
signed up, for example by setting their `profiles.role` to `admin` in the
Supabase SQL Editor. Do not expose the service-role key or allow users to
choose their role during signup.

## Server endpoints

- `POST /api/auth/signup`, `POST /api/auth/signin`, `POST /api/auth/signout`,
  and `GET /api/auth/session` manage cookie-backed sessions.
- `GET|POST|PATCH /api/faculty/profile` lets faculty create or edit their own
  profile. `GET|POST /api/faculty/availability` and
  `PATCH|DELETE /api/faculty/availability/:availabilityId` manage only their
  own availability.
- `PATCH /api/admin/faculty/:facultyProfileId/verification` verifies faculty.
- `GET /api/admin/faculty/verification` lists unverified faculty awaiting review.
- `POST /api/admin/faculty/import` previews/imports CSV rows and sends account invitations.
- `POST /api/faculty/:facultyId/reports` submits a faculty report;
  `GET|PATCH /api/admin/faculty/reports` supports administrator review.
- `PATCH /api/admin/profiles/:profileId/role` assigns account roles.
- `/api/admin/campus/buildings` and `/api/admin/campus/rooms` provide
  admin-only listing and creation; item routes support updates and deletion.
- `GET /api/faculty`, `GET|POST /api/faculty/search`,
  `GET /api/faculty/:facultyId`,
  `GET /api/faculty/:facultyId/availability`, and
  `GET /api/faculty/:facultyId/presence` provide faculty discovery and status.
- `GET|POST /api/student/queries` provides student-only Gemini Q&A and query
  history. Student questions are sent to Gemini; do not include sensitive
  personal information.

Every protected handler verifies the Supabase user and role server-side.
RLS remains enabled as the database enforcement layer.

Set `FACULTY_DATA_SOURCE=mock` to use clearly labeled sample faculty records,
and `FACULTY_ATTENDANCE_PROVIDER=mock` to simulate campus presence. With no
attendance provider configured, presence is returned as `unknown`; no biometric
or hardware attendance integration is assumed. The mock records are fictional
and are not official GNDEC Bidar data.

API success responses use `{ "data": ..., "error": null }`; errors use
`{ "data": null, "error": { "code": "...", "message": "..." } }`.
Both faculty search methods return `{ "data": { "results": [...] }, "error": null }`.
Search failures use the agreed `SEARCH_FAILED` error code and
`Unable to search faculty` message.
