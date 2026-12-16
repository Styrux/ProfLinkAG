# ProfLink Frontend

This project provides the React + TypeScript frontend for ProfLink.

## Getting started

1. Install dependencies:
   ```powershell
   cd frontend
   npm install
   ```
2. Copy the environment example file:
   ```powershell
   Copy-Item .env.example .env
   ```
3. Start the app:
   ```powershell
   npm run dev
   ```
4. Open the local Vite URL shown in the terminal.

## Environment variables

The public professor directory reads the `public_professors` Supabase view. Configure these values in
`frontend/.env.local` for local development and as Vercel project environment variables for
production:

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-key
```

The `public_professors` view must provide the professor table `id`, `department_code`, `last_name`, and `given_names`, along
with `email`, `facebook`, `linkedin` and their boolean consent columns `email_consent`,
`facebook_consent`, and `linkedin_consent`. Each contact is requested separately with its matching
consent filter set to `true`, and the frontend also checks for an exact `true` before displaying it.
Grant read-only access to the view only; do not use a Supabase service-role/secret key in the
frontend. In Vercel, set the project root directory to `frontend`, use `npm run build`, and set the
output directory to `dist`.

## Scripts

```powershell
npm run dev
npm run build
npm run test
npm run lint
```

The frontend is intentionally scaffolded with placeholder pages and route stubs; feature logic will be added in later steps.
