-- Removes everything created by test-data.sql and by the tests (children first because of foreign keys)
DELETE FROM tool_sessions WHERE student_id IN (SELECT id FROM students WHERE student_id LIKE 'TEST-%');
DELETE FROM students WHERE student_id LIKE 'TEST-%';
DELETE FROM colleges WHERE college_name LIKE 'TEST-%';
