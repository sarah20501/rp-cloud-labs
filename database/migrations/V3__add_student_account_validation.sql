-- V3: Add student account validation

ALTER TABLE students
ADD COLUMN is_validated BOOLEAN NOT NULL DEFAULT FALSE;
