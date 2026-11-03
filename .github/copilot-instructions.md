# ProfLink: Project Context

ProfLink is a web platform for Polytechnic University of the Philippines (PUP) that centralizes all professors (regular and part-time) into a searchable directory, builds weekly class schedules, and shows a university calendar.

## Tech stack
- Backend: Java 21, Spring Boot 3.x, Maven, Spring Data JPA, Spring Validation, Spring Security (added later), Flyway, Lombok, springdoc-openapi
- Database: PostgreSQL
- Frontend: React + TypeScript (Vite), React Router, TanStack Query, Axios, Tailwind CSS
- Testing: JUnit 5, Mockito, Testcontainers (backend); Vitest + React Testing Library (frontend)

## Roles
- STUDENT: no login; public read access to directory, schedule builder, calendar
- BLOCK_PRESIDENT: login required; must be approved by an admin; can access the Student Services Office Directory
- DEPARTMENT_ADMIN: manages data for their own department; can access the Student Services Office Directory
- SUPER_ADMIN: developers; full access

## Business rules
- Professor contact details (EMAIL, FACEBOOK, MOBILE) are stored per field, each with its own consent flag. NEVER return a contact value to the client unless its consent flag is true.
- Class schedules are provided by department chairpersons. The schedule builder only reads and displays them; it does not create them.
- The Student Services Office Directory is restricted to approved block presidents (their own block's college), department admins, and super admins.

## Conventions
- Backend base package: com.proflink
- Layered architecture: controller -> service -> repository. Use DTOs (Java records); never expose JPA entities in API responses.
- REST endpoints are prefixed with /api/v1
- Use constructor injection, Bean Validation annotations, and a global @RestControllerAdvice for errors
- Database changes only through Flyway migrations (never ddl-auto update)
- Frontend: functional components, hooks, strict TypeScript, feature-based folders
- Write clean, commented code and include tests for new logic