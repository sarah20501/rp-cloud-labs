# Database Testing and Integration Tests - POST /sessions

**Owner:** Usengimana Valens (Database Testing Engineer)

## Purpose
Prove that `POST /sessions` writes to PostgreSQL correctly: successful requests insert exactly one row, failed requests insert nothing, and the database rules keep the data consistent.

## Test database
- PostgreSQL 17 from `docker-compose.yml` (service `db`), schema created by Flyway migrations V1-V3.
- Test data: `database/test/test-data.sql` (2 colleges, 3 students: validated, unvalidated, validated in another college). Every test row starts with `TEST-`, so real data is never touched.
- Cleanup: `database/test/cleanup-test-data.sql` (children deleted first because of foreign keys). The tests run it before and after.
- Both scripts are safe to run more than once.

## How to run
    docker compose up -d db
    docker compose run --rm flyway
    cd api
    npm install
    node --test test/integration/sessions.db.test.js

The test starts the real API (`src/index.js`) on port 3101, sends real HTTP requests, then checks the rows in the database.

## Test cases
| ID | Scenario | Expected result |
|---|---|---|
| DB-01 | Valid request | 201; exactly one new `PENDING` row |
| DB-02 | Valid request, check the row | Row linked to the right student, correct tool, has `requested_at` |
| DB-03 | Two valid requests | Two separate rows with different IDs |
| DB-04 | Missing field | 400; no row inserted |
| DB-05 | Unknown student | 404; no row inserted |
| DB-06 | Student with the wrong college | 404; no row inserted |
| DB-07 | Unvalidated student | 403; no row inserted |
| DB-08 | Session for a student that does not exist | Database rejects it (foreign key) |
| DB-09 | Invalid status value | Database rejects it (check constraint) |
| DB-10 | Duplicate student ID | Database rejects it (unique constraint) |
| DB-11 | Students without a college | None exist (referential integrity) |

## Consistency checks (manual)
`database/test/consistency-checks.sql` has 5 queries that must each return no rows (orphan sessions, orphan students, invalid status, negative capacity, duplicate student IDs).

    docker compose exec -T db psql -U rp_user -d rp_cloud_labs -f /dev/stdin < database/test/consistency-checks.sql

## Notes
- The capacity check and Kafka event are not in the current `main` version of `POST /sessions`, so they are not covered here.
