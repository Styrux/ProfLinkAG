# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Students** use public read-only tools to find regular and part-time professors, plan around published weekly class schedules, and check the university calendar.
- **Approved block presidents** use the Student Services Office Directory for their own block's college.
- **Department admins** manage data for their own department and can access the Student Services Office Directory.
- **Super admins** have full access.

## Product Purpose

ProfLink is a Polytechnic University of the Philippines (PUP) web platform that brings professor discovery, weekly schedule planning, and the university calendar together. It also provides a restricted Student Services Office Directory to authorized users.

## Positioning

The confirmed distinction is the combination of these PUP-focused academic discovery and planning tools with role-restricted office information. Any further differentiation or competitive claim is undecided.

## Operating Context

Students need to find professor information and consult class schedules and university dates. Department chairpersons provide class schedules; students use the schedule builder to read and display them.

## Capabilities and Constraints

- Students do not log in and have public read access to the professor directory, schedule builder, and calendar.
- The schedule builder reads and displays schedules; it does not create or edit them.
- Student Services Office Directory access is restricted to approved block presidents (their own block's college), department admins, and super admins.
- Professor EMAIL, FACEBOOK, and MOBILE values each have a separate consent flag. Never return a contact value to a client unless its corresponding consent flag is true.
- Department admins manage only data for their own department.
- The project instructions identify PostgreSQL as the database. The current backend README describes access through the Supabase REST API, while the backend `pom.xml` does not include Spring Data JPA or Flyway; reconcile this implementation detail before database changes.

## Brand Commitments

The product name is ProfLink. The frontend setup brief specifies a PUP-inspired maroon primary color. No additional brand voice or identity constraints are established.

## Evidence on Hand

The repository contains frontend implementations for the directory, schedule, calendar, offices, and authentication areas. No verified testimonials, usage metrics, or external outcome evidence is established; do not invent any.

## Product Principles

- Keep core student discovery and planning available without login.
- Treat consent as field-specific for professor contact details.
- Treat published class schedules as read-only source data.
- Enforce role and scope boundaries for restricted office information and departmental administration.
