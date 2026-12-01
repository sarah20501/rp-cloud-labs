# Activity 8: Software Testing Strategy

## 1. Introduction

This document describes the testing strategy for the Tool-Session Service project. It explains how the group will test the application to ensure that its features and integrated components work correctly.

The testing strategy will guide all six group members during Activity 8.

## 2. Purpose of the Testing Strategy

The purpose is to define the methods, responsibilities, tools, and procedures that will be used to test the application.

The strategy aims to:

1. Verify that the application meets its functional requirements.
2. Identify errors before the application is considered complete.
3. Verify communication between the API, PostgreSQL, Redis, and Kafka.
4. Confirm that student account validation works correctly.
5. Ensure that college license capacity restrictions are respected.
6. Verify that automated tests run correctly through GitHub Actions.

## 3. Testing Approach

The group will use the following testing approaches.

### 3.1 Functional Testing

Functional testing will verify that the application behaves according to its requirements.

Examples:
- A validated student can request a tool session.
- An unvalidated student cannot request a tool session.
- Requests with missing information are rejected.
- Requests are rejected when college license capacity is full.

### 3.2 Integration Testing

Integration testing will verify that the different components communicate correctly.

The team will test:

- API and PostgreSQL: Confirm that session information is stored correctly.
- API and Redis: Confirm that active-session counts are updated.
- API and Kafka: Confirm that session events are published.

### 3.3 Boundary Value Analysis

Boundary value analysis will test values at the minimum and maximum limits of college license capacity.

The allowed capacity is 5 to 100.

The following values will be tested:

| Value | Description |
|---|---|
| 4 | Below minimum |
| 5 | Minimum allowed |
| 6 | Just above minimum |
| 99 | Just below maximum |
| 100 | Maximum allowed |
| 101 | Above maximum |

### 3.4 Equivalence Partitioning

Equivalence partitioning will divide input values into groups that are expected to produce similar results.

For license capacity:

- Valid group: 5â€“100.
- Invalid group: Less than 5.
- Invalid group: Greater than 100.

### 3.5 Automated Testing

Automated tests will be implemented and executed using GitHub Actions.

The automated tests will help identify problems whenever changes are pushed to the repository.

## 4. Testing Tools and Technologies

| Tool | Purpose |
|---|---|
| Node.js | Running the backend application |
| Express.js | Providing API endpoints |
| PostgreSQL | Database testing |
| Redis | Caching and active-session testing |
| Kafka | Event publishing testing |
| Docker Compose | Running application services |
| Node.js built-in test runner (node:test) | Writing and executing automated tests |
| GitHub Actions | Automating the testing process |
| Visual Studio Code | Developing and reviewing test files |

## 5. Testing Procedure

The group will follow these steps:

1. Prepare the testing environment.
2. Start the required application services.
3. Prepare test data for validated and unvalidated students.
4. Execute functional test cases.
5. Perform database integration tests.
6. Test Redis active-session count updates.
7. Test Kafka event publishing.
8. Perform equivalence partitioning and boundary value analysis.
9. Execute automated tests.
10. Record test results and report identified errors.
11. Correct identified problems and repeat failed tests.
12. Review and document the final results.

## 6. Roles and Responsibilities

| Member | Responsibility |
|---|---|
| Manishimwe Sarah | Coordinate the testing process, prepare the test plan, monitor progress, and review results. |
| Usengimana Valens | Test database operations and integration. |
| Uwimpuhwe Agrippine | Test account validation and collaborate on the decision table. |
| Iyaremye Levis Figo | Test license capacity and prepare equivalence partitioning and boundary value analysis. |
| Agasaro Keza Douce | Test Redis caching and active-session counts. |
| Igiraneza Jean Wilson | Test Kafka events and implement GitHub Actions automation. |

## 7. Test Result Recording

The group will record the results of each test case using the following format:

| Test ID | Expected Result | Actual Result | Status |
|---|---|---|---|
| TC01 | Session created successfully | To be recorded | Pending |
| TC02 | Unvalidated account rejected | To be recorded | Pending |
| TC03 | Invalid request rejected | To be recorded | Pending |
| TC04 | Database stores session correctly | To be recorded | Pending |
| TC05 | License capacity enforced | To be recorded | Pending |
| TC06 | Redis count updated correctly | To be recorded | Pending |
| TC07 | Kafka event published | To be recorded | Pending |

The actual results will be added after the tests have been executed.

## 8. Continuous Integration Testing

GitHub Actions will be used to automate the testing process.

The team will perform the following activities:

1. Add an automated testing stage to the GitHub Actions workflow.
2. Run the automated tests after code changes.
3. Introduce a controlled test failure to verify that the pipeline detects errors.
4. Capture evidence of the failed pipeline (red).
5. Revert the deliberate failure.
6. Run the pipeline again.
7. Capture evidence of the successful pipeline (green).

## 9. Quality Assurance and Testing

Quality Assurance (QA) focuses on improving the processes used to develop software and preventing defects.

Testing focuses on executing the application or its components to identify defects.

For example:

- QA: Defining standards, reviewing development processes, and planning testing activities.
- Testing: Sending requests to the API and checking whether the expected results are returned.

Both QA and testing help improve software quality.

## 10. Conclusion

This testing strategy provides a structured approach for testing the Tool-Session Service. It defines the testing methods, tools, responsibilities, and procedures that the group will follow.

By applying this strategy, the group aims to identify errors, verify the integration of the system components, and improve the reliability of the application.

The actual test results and supporting evidence will be recorded after testing is completed.
