Set up the backend project for ProfLink in a /backend folder (Spring Boot 3.x, Java 21, Maven).

Dependencies: Spring Web, Spring Data JPA, Validation, PostgreSQL driver, Flyway (core + flyway-database-postgresql), Lombok, springdoc-openapi-starter-webmvc-ui, Spring Boot DevTools, Spring Boot Test, Testcontainers (postgresql + junit-jupiter).

Requirements:
1. Base package com.proflink with subpackages: config, common (exceptions, base entity, response wrappers), and feature packages: professor, academic (colleges, departments, subjects), schedule, calendar, user, office.
2. application.yml with a "dev" profile reading the datasource URL, username, and password from environment variables (defaults for local dev), spring.jpa.hibernate.ddl-auto=validate, and Flyway enabled.
3. A docker-compose.yml at the repo root that runs PostgreSQL 16 with a named volume, a proflink database, and credentials via a .env file. Also create a .env.example.
4. A BaseEntity @MappedSuperclass with id (Long, identity), createdAt, updatedAt using JPA auditing (enable @EnableJpaAuditing).
5. A GlobalExceptionHandler (@RestControllerAdvice) returning a consistent ErrorResponse record (timestamp, status, error, message, path, optional field errors) for validation errors, ResourceNotFoundException, and generic exceptions.
6. A CORS config allowing the frontend origin http://localhost:5173 in dev.
7. A /api/v1/health endpoint and Swagger UI available at /swagger-ui.html.
8. A .gitignore for Java/Maven/IDE files and a short backend/README.md explaining how to run the project.

Do not create any feature entities yet. Make sure the app starts successfully and show me the final folder structure.