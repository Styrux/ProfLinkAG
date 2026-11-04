# ProfLink Backend

This is the Spring Boot backend for the ProfLink platform.

## Prerequisites
- Java 21
- Docker Desktop (for PostgreSQL)
- Maven 3.9+

## Run PostgreSQL
```bash
docker compose up -d postgres
```

## Configure environment variables
The application reads database settings from environment variables with local defaults:

- `DB_URL` (default `jdbc:postgresql://localhost:5432/proflink`)
- `DB_USERNAME` (default `proflink`)
- `DB_PASSWORD` (default `proflink`)

You can copy `.env.example` to `.env` and update values locally.

## Run the app
```bash
cd backend
mvn spring-boot:run
```

The app will start on `http://localhost:8080`.

- Health endpoint: `http://localhost:8080/api/v1/health`
- Swagger UI: `http://localhost:8080/swagger-ui.html`
