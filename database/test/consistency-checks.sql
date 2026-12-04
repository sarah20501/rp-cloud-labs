-- Database consistency checks (run with psql). Each query must return 0 rows.
-- Owner: Usengimana Valens

-- C1: no session points to a missing student
SELECT ts.id FROM tool_sessions ts LEFT JOIN students s ON s.id = ts.student_id WHERE s.id IS NULL;

-- C2: no student points to a missing college
SELECT s.id FROM students s LEFT JOIN colleges c ON c.id = s.college_id WHERE c.id IS NULL;

-- C3: every session has a valid status
SELECT id FROM tool_sessions WHERE status NOT IN ('PENDING', 'APPROVED', 'REJECTED');

-- C4: no negative license capacity
SELECT id FROM colleges WHERE license_capacity < 0;

-- C5: no duplicate student IDs
SELECT student_id FROM students GROUP BY student_id HAVING COUNT(*) > 1;
