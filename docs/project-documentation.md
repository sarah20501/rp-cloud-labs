# RP-Cloud Labs – Project Documentation Report

## 1. Introduction

RP-Cloud Labs is a proposed cloud-based platform designed to help Rwanda Polytechnic students and lecturers access learning software through hosted tools without installing the software on their personal computers.

The project focuses on developing a Tool-Session Service that receives requests from students and lecturers and checks available software license capacity before allocating tool sessions.

This documentation explains the project objectives, system architecture, technologies, implementation, testing, and future improvements.

## 2. Project Objectives

The main objectives are:

1. Allow students and lecturers to request access to hosted learning tools.
2. Check available software license capacity before allocating sessions.
3. Track active tool sessions.
4. Use Redis to cache frequently accessed information.
5. Use Apache Kafka for asynchronous event communication.
6. Use PostgreSQL to store system information.
7. Use Docker to package and run the application services.
8. Support automated development and deployment using CI/CD tools.

## 3. System Architecture

The project follows a microservices-oriented architecture. The main components are:

### 3.1 Students and Lecturers

These are the users who request access to learning tools through the platform.

### 3.2 Tool-Session API

The API receives HTTP requests from users. It is developed using Node.js and Express.js.

### 3.3 PostgreSQL Database

PostgreSQL is used as the persistent database for storing student information, college information, and tool-session requests.

### 3.4 Redis Cache

Redis is included in the system architecture to support caching and improve access to frequently requested information.

### 3.5 Apache Kafka

Kafka is included to support asynchronous communication between system components through events.

### 3.6 Architecture Diagram

The architecture diagram is available in:

`docs/architecture.md`

It shows how users, the API, PostgreSQL, Redis, and Kafka are connected.

## 4. Technologies and Tools

| Technology | Purpose |
|---|---|
| Node.js | Runs the JavaScript application |
| Express.js | Develops the REST API |
| PostgreSQL 17 | Persistent database |
| pg | Connects Node.js to PostgreSQL |
| Redis | Caching |
| Apache Kafka | Event messaging |
| Docker | Containerization |
| Docker Compose | Runs multiple services |
| Git | Version control |
| GitHub | Code hosting and collaboration |
| Flyway 10 | Database migration management |
| GitHub Actions | CI/CD automation |
| Kubernetes | Planned container orchestration |

## 5. Project Directory Structure

The main project directory is organized as follows:

```text
rp-cloud-labs-tool-session-service/
│
├── api/
│   ├── src/
│   │   ├── config/
│   │   │   └── database.js
│   │   └── index.js
│   ├── Dockerfile
│   ├── package.json
│   └── package-lock.json
│
├── database/
│   └── migrations/
│       ├── V1__create_tool_sessions.sql
│       └── V2__add_license_capacity_to_colleges.sql
│
├── docs/
│   ├── architecture.md
│   ├── database/
│   │   └── database-integration.md
│   ├── docker-configuration.md
│   ├── container-connectivity-testing.md
│   └── project-documentation.md
│
├── docker-compose.yml
├── README.md
└── .gitignore
```

The `api` directory contains the application source code, database connection configuration, and Docker configuration.

The `database` directory contains SQL migration files managed by Flyway.

The `docs` directory contains project documentation and technical reports.

The `docker-compose.yml` file defines the services used by the project.

The `README.md` file provides an overview and instructions for running the project.

## 6. Application Implementation

The application is developed using Node.js and Express.js. The API communicates with PostgreSQL to retrieve student information and store tool-session requests.

The API provides the following endpoints:

### 6.1 Home Endpoint

- HTTP method: GET
- URL: `http://localhost:3001/`

Serves the RP-Cloud Labs Student Portal homepage.

### 6.2 Health Check Endpoint

- HTTP method: GET
- URL: `http://localhost:3001/health`

Checks whether the API is running.

### 6.3 Create Session Endpoint

- HTTP method: POST
- URL: `http://localhost:3001/sessions`

Receives a student's tool-session request, checks the student record and college, and saves the request in PostgreSQL.

Example request:

```json
{
  "studentId": "TEST001",
  "college": "Test College",
  "tool": "Jupyter Notebook"
}
```

A successful request returns HTTP 201 and a session record with the default status `PENDING`.

## 7. Docker Configuration

Docker is used to package and run the project services in containers.

The project uses Docker Compose to manage the following services:

| Service | Docker Compose Service Name | Host Port | Container Port |
|---|---|---:|---:|
| API | api | 3001 | 3000 |
| PostgreSQL | db | 5433 | 5432 |
| Redis | redis | 6379 | 6379 |
| Kafka | kafka | 9092 | 9092 |

### 7.1 PostgreSQL Configuration

The PostgreSQL service uses:

- Database: `rp_cloud_labs`
- Username: `rp_user`
- Password: `rp_password`
- Host port: `5433`
- Container port: `5432`

The API connects to PostgreSQL using the Docker Compose service name `db` and port `5432`.

These credentials are for development purposes only.

### 7.2 Docker Network

All four main services are configured to use a shared bridge network named:

`rp-cloud-network`

This allows containers to communicate with each other using their Docker Compose service names.

### 7.3 Persistent Volumes

Docker volumes are configured to preserve data:

- `postgres_data`
- `kafka_data`

These volumes help retain data when containers are stopped or recreated.

### 7.4 Flyway Database Migrations

Flyway is used to manage PostgreSQL database schema changes.

The project includes:

- V1: Create tool sessions.
- V2: Add license capacity to colleges.

Flyway applies these migrations to the PostgreSQL database when the services are started.

## 8. Running the Project

Before starting the application, ensure Docker Desktop is installed and running.

Open PowerShell or another terminal in the project root directory.

### Step 1: Build and start services

```powershell
docker compose up --build -d
```

### Step 2: Check running containers

```powershell
docker compose ps
```

### Step 3: View API logs

```powershell
docker compose logs api
```

### Step 4: Test the home endpoint

```powershell
Invoke-RestMethod http://localhost:3001/
```

### Step 5: Test the health endpoint

```powershell
Invoke-RestMethod http://localhost:3001/health
```

### Step 6: Check PostgreSQL connection

```powershell
docker compose exec db pg_isready -U rp_user -d rp_cloud_labs
```

### Step 7: View Flyway migration logs

```powershell
docker compose logs flyway
```

### Step 8: Stop the services

```powershell
docker compose down
```

To stop the containers and delete their persistent volumes, use:

```powershell
docker compose down -v
```

**Warning:** The second command deletes the stored PostgreSQL and Kafka volume data. Do not use it unless you intentionally want to remove that data.

## 9. Testing and Verification

Testing was performed to verify the API, PostgreSQL database, database migrations, and session request operations.

### 9.1 API Home Endpoint

The API home endpoint was accessed successfully.

Command:

```powershell
Invoke-RestMethod http://localhost:3001/
```

Result: The Student Portal HTML page was returned successfully.

### 9.2 API Health Check

The API health endpoint was tested successfully.

Command:

```powershell
Invoke-RestMethod http://localhost:3001/health
```

Result:

```text
status service
------ -------
UP     Tool-Session Service
```

### 9.3 PostgreSQL Testing

PostgreSQL was tested to confirm that the database was healthy and accepting connections.

Command:

```powershell
docker compose exec db pg_isready -U rp_user -d rp_cloud_labs
```

### 9.4 Flyway Migration Testing

Flyway successfully applied the following migrations:

- V1: Create tool sessions.
- V2: Add license capacity to colleges.

The database schema reached version V2.

### 9.5 Successful Session Request

The `POST /sessions` endpoint was tested with a valid student and college.

Result: HTTP 201 – Request submitted successfully.

The session request was saved in PostgreSQL with status `PENDING`.

### 9.6 Database Persistence Verification

The database was queried to confirm that the session request was saved.

Command:

```powershell
docker compose exec db psql -U rp_user -d rp_cloud_labs -c "SELECT * FROM tool_sessions;"
```

Result:

| id | student_id | tool_name | status |
|---:|---:|---|---|
| 1 | 1 | Jupyter Notebook | PENDING |

This confirmed that the session request was stored successfully in PostgreSQL.

### 9.7 Invalid Student Testing

An unknown student ID was submitted.

Result: HTTP 404 – Student not found in the specified college.

The API correctly rejected the request.

### 9.8 Missing Fields Testing

A request without the required tool field was submitted.

Result: HTTP 400 – Please provide studentId, college, and tool.

The API correctly rejected the incomplete request.

### 9.9 Redis Verification Command

The following command can be used to check whether Redis responds:

```powershell
docker compose exec redis redis-cli ping
```

Expected response:

```text
PONG
```

### 9.10 Kafka Verification Command

The following command can be used to check whether Kafka responds to a topic-list request:

```powershell
docker compose exec kafka kafka-topics --bootstrap-server kafka:9092 --list
```

An empty result means no topics are currently listed. This check does not prove that message production and consumption have been implemented.

### 9.11 Container Network Testing

Docker Compose creates a shared bridge network that allows the services to communicate using their service names.

## 10. Git and GitHub Collaboration

Git and GitHub are used to support collaboration among group members.

The project uses separate branches for different development tasks.

Examples include:

- `feature/tool-session-service-integration`
- `feature/docker-configuration`
- `feature/container-connectivity-testing`
- `feature/valens-activity-7-database`

Each group member works on an assigned branch and pushes their changes to GitHub.

Pull requests are used to review proposed changes before merging them into the integration branch.

This approach helps the team work together while keeping changes organized.

## 11. Current Project Status

The RP-Cloud Labs Tool-Session Service has an initial working implementation with Docker-based services and PostgreSQL integration.

### Implemented Components

- Express.js API with home and health endpoints.
- PostgreSQL database connection using the Node.js `pg` driver.
- Student and college lookup from PostgreSQL.
- Tool-session request insertion into PostgreSQL.
- Flyway database migrations V1 and V2.
- API validation and error handling for missing fields and unknown students.
- Docker Compose configuration for API, PostgreSQL, Redis, and Kafka.
- Persistent PostgreSQL and Kafka volumes.
- Successful testing of session request storage.
- Project architecture and technical documentation.

### Components Requiring Further Development

- User authentication and authorization.
- Software license capacity checking.
- Redis caching operations.
- Kafka event production and consumption.
- Automated testing and GitHub Actions.
- Kubernetes deployment and orchestration.

The project is being developed collaboratively, with each group member responsible for assigned activities.

## 12. Challenges and Future Improvements

The project requires additional development to become a complete working Tool-Session Service.

Future improvements include:

1. Implementing user authentication and role management.
2. Completing software license capacity checking.
3. Developing tool-session allocation and tracking.
4. Implementing Redis caching.
5. Developing Kafka producers and consumers.
6. Adding automated tests and GitHub Actions workflows.
7. Deploying the services using Kubernetes.
8. Improving security and configuration management for production deployment.

**Institution:** Rwanda Polytechnic

**Project:** RP-Cloud Labs – Tool-Session Service