Set up the frontend for ProfLink in a /frontend folder using Vite + React + TypeScript.

Install and configure: Tailwind CSS, React Router, TanStack Query, Axios, Vitest + React Testing Library, ESLint + Prettier.

Requirements:
1. Folder structure:
   src/
     api/            (axios instance + per-feature API modules)
     components/     (shared UI: Button, Input, Select, Card, Spinner, EmptyState)
     features/       (directory, schedule, calendar, offices, auth)
     layouts/        (MainLayout with navbar + footer)
     pages/
     routes/
     hooks/
     types/
     utils/
2. An Axios instance reading the base URL from VITE_API_BASE_URL (default http://localhost:8080/api/v1) with a response interceptor that normalizes errors.
3. React Router with placeholder pages and a navbar linking to: Directory (/), Schedule Builder (/schedule), University Calendar (/calendar), Student Services Offices (/offices), and Login (/login).
4. A ProtectedRoute component stub that will later check the user's role (BLOCK_PRESIDENT, DEPARTMENT_ADMIN, SUPER_ADMIN). For now it should read from a placeholder AuthContext.
5. QueryClientProvider set up in main.tsx.
6. Tailwind theme with a maroon primary color (PUP-inspired) and a clean, responsive, mobile-first layout.
7. A .env.example and a frontend/README.md explaining how to run the project.

Do not implement any feature logic yet. Make sure `npm run dev` and `npm run test` work.