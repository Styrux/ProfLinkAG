# ProfLink Backend

This is the Spring Boot backend for the ProfLink platform.

## Prerequisites
- Java 21
- Maven 3.9+

## Configure environment variables
The backend uses the Supabase REST API. Set these values in the repository-root `.env` file
(copy `.env.example` first) or provide them as environment variables:

- `SUPABASE_URL` — your project URL, such as `https://your-project.supabase.co`
- `SUPABASE_API_KEY` — a Supabase API key

The development profile reads `../.env` when launching Maven from the `backend` directory.
Keep the API key out of source control and frontend code. Authenticated API requests must include
the Supabase session's `Authorization: Bearer <access-token>` header; the backend validates it with
Supabase Auth and forwards it to PostgREST so the caller's row-level security policies apply.
Configure the required tables, views, RPC function, grants, and row-level security policies in the
Supabase project. Prefer a publishable/anon API key when the project's grants permit it.

## Run the app
```bash
cd backend
mvn spring-boot:run
```

The app will start on `http://localhost:8080`.

- Health endpoint: `http://localhost:8080/api/v1/health`
- Swagger UI: `http://localhost:8080/swagger-ui.html`

## Feature API

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/v1/professors` | Read the professor directory; contact values are returned only when their per-field consent flag is true. |
| `POST` | `/api/v1/professors` | Add a professor as an authenticated administrator; email, Facebook, and LinkedIn consent default to false. |
| `DELETE` | `/api/v1/professors?departmentCode=<code>&givenNames=<name>&lastName=<name>` | Permanently remove a professor as an authenticated administrator. |
| `GET` | `/api/v1/colleges` | List colleges. |
| `GET` | `/api/v1/departments` | List college departments. |
| `POST` | `/api/v1/access-requests` | Submit a public access request. |
| `GET` | `/api/v1/messages` | Read messages visible to the authenticated user through RLS. |
| `POST` | `/api/v1/messages` | Send a message using only `recipient_id` and `body`; the request must not include a sender ID. |
| `GET` | `/api/v1/messages/unread-count` | Count unread messages addressed to the authenticated user. |
| `GET` | `/api/v1/messages/recipients` | List chat recipients for ITECH administrators. |
| `PATCH` | `/api/v1/messages/read?senderId=<uuid>` | Mark unread messages from one conversation as read. |
| `GET` | `/api/v1/offices/department-admins` | Read department-admin profiles through the `get_department_admins` RPC. |

The weekly schedule and personal calendar entries are stored in `public.account_planner_data`,
scoped to the signed-in Supabase account by row-level security. Apply
`V5__create_account_planner_data.sql` to create the table and owner-only policies. On first sign-in,
existing browser-saved schedules and personal calendar entries are merged into that account and
removed from browser storage after the Supabase save succeeds. Signed-out users can view shared
calendar events but cannot save personal planner data. Calendar events created by an administrator
remain in `public.calendar_events` and are visible to all users; apply
`V4__create_shared_calendar_events.sql` for that table and its policies. Login is handled directly
by Supabase Auth, and the frontend also uses Supabase Realtime directly for live updates.

For message inserts that omit `sender_id`, configure the `messages.sender_id` column to populate
from the authenticated Supabase user (for example, with a `auth.uid()` default) and retain an
insert policy that verifies the sender. The backend does not accept a client-supplied sender ID.
