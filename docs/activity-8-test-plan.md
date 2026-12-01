# Activity 8: Software Testing Plan

## 1. Introduction

This document presents the testing plan for the Tool-Session Service project. The purpose of Activity 8 is to test the application and confirm that its main components work correctly.

The testing will involve all six group members. Each member will perform testing according to their assigned responsibility.

## 2. Objectives of Testing

The main objectives are:

1. To verify that students can successfully request tool sessions when their accounts are validated.
2. To confirm that unvalidated students cannot request tool sessions.
3. To test database operations and ensure session information is stored correctly.
4. To verify that college license capacity is respected.
5. To confirm that Redis correctly updates active-session counts.
6. To verify that Kafka events are published successfully.
7. To automate testing using GitHub Actions.

## 3. Scope of Testing

The testing will cover the following components:

- **API testing:** Testing the `POST /sessions` endpoint.
- **Database testing:** Checking successful and failed session insertions.
- **Account validation testing:** Checking validated and unvalidated student accounts.
- **License capacity testing:** Checking college license capacity values from 5 to 100.
- **Redis testing:** Checking active-session counts and updates.
- **Kafka testing:** Checking session event publishing.
- **CI testing:** Checking automated tests through GitHub Actions.

## 4. Testing Environment and Tools

The following tools and technologies will be used:

| Tool / Technology | Purpose |
|---|---|
| Node.js | Running the backend application |
| Express.js | Providing the REST API |
| PostgreSQL 17 | Storing student and session information |
| Redis 7 | Managing active-session counts |
| Kafka 7.7.1 | Publishing session events |
| Docker Compose | Running project services |
| Visual Studio Code | Writing and editing test files |
| PowerShell | Running commands and tests |
| GitHub | Managing branches and pull requests |
| GitHub Actions | Automating the testing process |

## 5. Testing Methods

### 5.1 Functional Testing

Functional testing checks whether the application performs the expected functions.

Examples:
- Creating a session for a validated student.
- Rejecting an unvalidated student.
- Rejecting requests with missing information.

### 5.2 Integration Testing

Integration testing checks whether different components work together correctly.

The team will test:
- API and PostgreSQL integration.
- API and Redis integration.
- API and Kafka integration.

### 5.3 Equivalence Partitioning

Equivalence partitioning divides input data into groups that are expected to behave similarly.

For example, license capacity values will be divided into:
- Valid values: 5 to 100.
- Invalid values: Below 5.
- Invalid values: Above 100.

### 5.4 Boundary Value Analysis

Boundary value analysis checks values at the edges of an allowed range.

For the license capacity range of 5 to 100, the team will test:

- 4: Below the minimum.
- 5: Minimum allowed value.
- 6: Just above the minimum.
- 99: Just below the maximum.
- 100: Maximum allowed value.
- 101: Above the maximum.

### 5.5 Automated Testing

Automated tests will be created and executed through GitHub Actions to check whether the application works correctly after code changes.

## 6. Proposed Test Cases

The following test cases will be used during Activity 8. Their actual results will be recorded after testing.

| Test ID | Test Description | Expected Result |
|---|---|---|
| TC01 | Submit a session request using a validated student account. | Session is created successfully. |
| TC02 | Submit a session request using an unvalidated student account. | Request is rejected with HTTP 403. |
| TC03 | Submit a request using an unknown student account. | Request is rejected. |
| TC04 | Submit a request with missing required fields. | Request is rejected with HTTP 400. |
| TC05 | Request a session when license capacity is available. | Session request is accepted. |
| TC06 | Request a session when license capacity is full. | Request is rejected. |
| TC07 | Create a successful session request and check Redis. | Active-session count is updated correctly. |
| TC08 | Create a successful session request and check Kafka. | The expected session event is published. |

## 7. Roles and Responsibilities

Each group member has a specific responsibility.

| Member | Assigned Role | Main Responsibility |
|---|---|---|
| Manishimwe Sarah | Testing Coordinator | Prepare the test plan, coordinate members, monitor progress, and review deliverables. |
| Usengimana Valens | Database Testing Engineer | Prepare the test database and test successful and failed database operations. |
| Uwimpuhwe Agrippine | Account Validation Tester | Test validated and unvalidated accounts and help prepare the decision table. |
| Iyaremye Levis Figo | License Capacity Testing Engineer | Perform equivalence partitioning, boundary value analysis, and capacity tests. |
| Agasaro Keza Douce | Redis and Performance Tester | Test Redis caching and active-session count updates. |
| Igiraneza Jean Wilson | Kafka Testing and CI Automation Engineer | Test Kafka event publishing and add automated testing to GitHub Actions. |

## 8. Testing Activities

The group will perform the following activities:

1. Prepare the test plan.
2. Define the testing strategy.
3. Prepare at least five test cases.
4. Perform equivalence partitioning.
5. Perform boundary value analysis.
6. Prepare a decision table for account validation and college capacity.
7. Develop automated test code.
8. Add an automated testing stage to GitHub Actions.
9. Deliberately introduce a test failure and verify that the pipeline fails.
10. Revert the failure and verify that the pipeline passes.
11. Review test results and prepare final documentation.
12. Explain the difference between Quality Assurance (QA) and Testing.

## 9. Entry Criteria

Testing can begin when:

- The Activity 7 implementation is merged into the main branch.
- The application and required services can be started.
- The database is available.
- Test data is prepared.
- The team has agreed on the testing responsibilities.

## 10. Exit Criteria

Testing will be considered complete when:

- All planned test cases have been executed.
- Test results have been recorded.
- Database, Redis, and Kafka integration tests have been performed.
- Automated testing is included in GitHub Actions.
- Evidence of a failing and a passing pipeline run is available.
- Identified problems have been documented.
- Activity 8 documentation is updated.

## 11. Testing Evidence

The group will collect the following evidence:

1. Screenshots of test execution.
2. Test case results showing pass or fail.
3. Evidence of database testing.
4. Evidence of Redis active-session count testing.
5. Evidence of Kafka event publishing.
6. GitHub Actions successful pipeline run.
7. GitHub Actions failed pipeline run.
8. Screenshots of merged pull requests.
9. Updated GitHub Projects task board.

## 12. Conclusion

This test plan provides a clear approach for testing the Tool-Session Service during Activity 8. Each group member has assigned responsibilities to ensure that the application is tested properly.

The testing process will help identify errors, verify the integration of the application components, and improve the reliability and quality of the system.

The actual test results and supporting evidence will be added after the testing activities are completed.