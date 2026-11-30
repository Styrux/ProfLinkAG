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
Keep the API key secret; do not commit `.env` or expose a privileged key in frontend code.
Supabase table access and row-level security policies must be configured in your Supabase project.

## Run the app
```bash
cd backend
mvn spring-boot:run
```

The app will start on `http://localhost:8080`.

- Health endpoint: `http://localhost:8080/api/v1/health`
- Swagger UI: `http://localhost:8080/swagger-ui.html`
