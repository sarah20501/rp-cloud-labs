# RP-Cloud Labs – PostgreSQL Database Integration

## 1. Introduction

This document describes the PostgreSQL database integration implemented for the RP-Cloud Labs Tool-Session Service as part of Activity 7.

The purpose of this work is to connect the Node.js and Express.js API to PostgreSQL, retrieve student information, save tool-session requests, and handle database-related errors.

**Assigned Developer:** Usengimana Valens – Database Developer

## 2. Objectives

The main objectives of the database integration are:

1. Establish a connection between the Express.js API and PostgreSQL.
2. Use the existing Flyway database schema.
3. Retrieve student records from the database.
4. Verify that a student belongs to the specified college.
5. Save tool-session requests in PostgreSQL.
6. Handle database errors and invalid requests.
7. Verify that submitted session requests are stored successfully.

## 3. Technologies Used

| Technology | Purpose |
|---|---|
| Node.js | Runs the API application |
| Express.js | Handles HTTP requests |
| PostgreSQL 17 | Stores student and session information |
| pg | Node.js PostgreSQL database driver |
| Docker | Runs the application and database containers |
| Docker Compose | Manages application services |
| Flyway 10 | Manages database schema migrations |

## 4. Database Structure

The database used is `rp_cloud_labs`.

### 4.1 Colleges Table

Stores information about colleges.

| Column | Description |
|---|---|
| id | Primary key |
| college_name | Name of the college |
| license_capacity | Available software license capacity |

### 4.2 Students Table

Stores student information.

| Column | Description |
|---|---|
| id | Primary key |
| student_id | Student identification number |
| full_name | Student's full name |
| college_id | Foreign key referencing colleges |

### 4.3 Tool Sessions Table

Stores submitted tool-session requests.

| Column | Description |
|---|---|
| id | Primary key |
| student_id | Foreign key referencing students.id |
| tool_name | Name of the requested tool |
| status | Session request status |
| requested_at | Date and time of the request |

The default session status is `PENDING`.

### 4.4 Database Relationships

- One college can have multiple students.
- Each student belongs to a college.
- One student can submit multiple tool-session requests.
- Each session request belongs to one student.

## 5. PostgreSQL Connection Configuration

The PostgreSQL Node.js driver was installed using:

```bash
npm install pg
```

A connection pool was created in:

`api/src/config/database.js`

The connection uses the following environment variables:

| Variable | Value |
|---|---|
| DB_HOST | db |
| DB_PORT | 5432 |
| DB_NAME | rp_cloud_labs |
| DB_USER | rp_user |
| DB_PASSWORD | Development password configured in Docker Compose |

The API connects to the PostgreSQL service using the Docker Compose service name `db`. The database is exposed on host port `5433` and uses port `5432` inside the Docker network.

The connection pool allows the API to communicate with PostgreSQL and execute database queries.

## 6. API Database Integration

The database integration was implemented in:

`api/src/index.js`

The API uses the `POST /sessions` endpoint to receive tool-session requests.

### 6.1 Request Information

The API expects the following JSON data:

```json
{
  "studentId": "TEST001",
  "college": "Test College",
  "tool": "Jupyter Notebook"
}
```

### 6.2 Student Lookup

The API retrieves the student using the student identification number and college name.

It joins the `students` and `colleges` tables to confirm that the student belongs to the specified college.

### 6.3 Session Insertion

After finding the student, the API retrieves the student's numeric database ID.

It inserts the request into the `tool_sessions` table with:

- Student database ID
- Requested tool name
- Default status of PENDING
- Automatically generated request timestamp

The database returns the inserted session information.

## 7. Error Handling

The API handles the following situations:

| Situation | HTTP Status | Response |
|---|---:|---|
| Successful session request | 201 | Request submitted successfully |
| Missing required fields | 400 | Please provide studentId, college, and tool |
| Student not found in specified college | 404 | Student not found in the specified college |
| Database error | 500 | Failed to submit session request |

Database errors are logged on the server, while the API returns a general error message to the client.

## 8. Testing and Verification

Testing was performed using PowerShell and Docker commands.

### 8.1 API Health Check

Command:

```powershell
Invoke-RestMethod http://localhost:3001/health
```

Result:

```json
{
  "status": "UP",
  "service": "Tool-Session Service"
}
```

### 8.2 Successful Session Request

A test student and college were inserted into PostgreSQL.

The API received a request for Jupyter Notebook.

Result:

```json
{
  "message": "Request submitted successfully",
  "session": {
    "id": 1,
    "student_id": 1,
    "tool_name": "Jupyter Notebook",
    "status": "PENDING"
  }
}
```

### 8.3 Database Verification

Command:

```powershell
docker compose exec db psql -U rp_user -d rp_cloud_labs -c "SELECT * FROM tool_sessions;"
```

Result:

| id | student_id | tool_name | status |
|---:|---:|---|---|
| 1 | 1 | Jupyter Notebook | PENDING |

This confirmed that the session request was saved successfully in the new Docker Compose PostgreSQL database.

### 8.4 Unknown Student Test

A request was submitted using an unknown student ID.

Result:

```json
{
  "message": "Student not found in the specified college"
}
```

The API correctly rejected the request with HTTP status 404.

### 8.5 Missing Fields Test

A request was submitted without the tool field.

Result:

```json
{
  "message": "Please provide studentId, college, and tool"
}
```

The API correctly rejected the incomplete request with HTTP status 400.

## 9. Implementation Results

The following database integration tasks were completed:

1. Installed the PostgreSQL Node.js driver.
2. Created a PostgreSQL connection pool.
3. Configured database environment variables.
4. Connected the API to the PostgreSQL database.
5. Retrieved student information using SQL queries.
6. Inserted tool-session requests into PostgreSQL.
7. Implemented request validation and error handling.
8. Tested successful and unsuccessful requests.
9. Verified saved session records directly in PostgreSQL.
10. Applied the database migrations using Flyway.

## 10. Conclusion

The PostgreSQL database integration for the RP-Cloud Labs Tool-Session Service was successfully implemented and tested.

The API can retrieve student information, verify the student's college, save tool-session requests, and handle invalid requests.

The testing results confirmed that submitted session requests are stored in PostgreSQL with the correct student reference and default PENDING status.

**Institution:** Rwanda Polytechnic

**Project:** RP-Cloud Labs – Tool-Session Service

**Activity:** Activity 7 – Database Integration

**Assigned Developer:** Usengimana Valens