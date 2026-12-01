-- Test data for Activity 8 database/integration tests
-- Owner: Usengimana Valens (Database Testing Engineer)
-- Run AFTER the Flyway migrations (V1-V3). Safe to run many times.
-- All test rows use the prefix TEST- so they never clash with real data.

INSERT INTO colleges (college_name, license_capacity) VALUES
    ('TEST-COLLEGE-A', 50),
    ('TEST-COLLEGE-B', 5)
ON CONFLICT (college_name) DO UPDATE SET license_capacity = EXCLUDED.license_capacity;

INSERT INTO students (student_id, full_name, college_id, is_validated)
SELECT 'TEST-VALID-001', 'Test Validated Student', id, TRUE
FROM colleges WHERE college_name = 'TEST-COLLEGE-A'
ON CONFLICT (student_id) DO UPDATE SET is_validated = TRUE, college_id = EXCLUDED.college_id;

INSERT INTO students (student_id, full_name, college_id, is_validated)
SELECT 'TEST-UNVALID-001', 'Test Unvalidated Student', id, FALSE
FROM colleges WHERE college_name = 'TEST-COLLEGE-A'
ON CONFLICT (student_id) DO UPDATE SET is_validated = FALSE, college_id = EXCLUDED.college_id;

INSERT INTO students (student_id, full_name, college_id, is_validated)
SELECT 'TEST-VALID-B-001', 'Test Validated Student B', id, TRUE
FROM colleges WHERE college_name = 'TEST-COLLEGE-B'
ON CONFLICT (student_id) DO UPDATE SET is_validated = TRUE, college_id = EXCLUDED.college_id;
