# ProfLink Code-to-ER Diagram

The current database integration uses Supabase/PostgreSQL REST tables and views. JPA entities are not present in this repository, so this diagram reflects the tables and relationships evidenced in the backend migrations and frontend/backend Supabase queries.

The DBML source is in [`code-to-er-diagram.dbml`](./code-to-er-diagram.dbml).

For the application code structure, see the [DBML class diagram](./code-class-diagram.dbml).

## Relationship and Access Notes

- `auth.users` is managed by Supabase Auth. `raw_app_meta_data.role` and `raw_app_meta_data.department` identify role and department scope.
- `get_department_admins()` joins `auth.users` to `profiles` and returns approved department-administrator profile data.
- `messages.sender_id` and `messages.recipient_id` reference Supabase user IDs. Row Level Security permits each participant to read a thread, recipients to mark it read, and senders to create messages.
- `public_professors` is a read-oriented Supabase view over `professors` and academic lookup data. Public directory responses must expose a contact only when its matching consent flag is `true`.
- `access_requests` stores block-president access submissions and is insert-only for public and authenticated roles under its migration policy.
- The weekly schedule and its history are currently persisted in browser `localStorage`, not in PostgreSQL. The university calendar implementation is also frontend-only unless a Supabase table is added later.
