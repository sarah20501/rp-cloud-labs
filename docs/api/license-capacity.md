# POST /sessions - License Capacity Rule

**Owner:** Iyaremye Levis Figo (Backend Developer - License Capacity)
**Code:** `api/src/licenseCapacity.js` | **Tests:** `api/test/licenseCapacity.test.js`

## Rule
A student can request a tool session only if their college still has free licence seats:

    active sessions of the college  <  colleges.license_capacity

Active sessions are `tool_sessions` rows with status `PENDING` or `APPROVED` for students of that college. `REJECTED` sessions do not use a licence.

## Order of checks inside POST /sessions
1. Validate the request body (400).
2. Student exists and `is_validated = true` (404 / 403) - Agrippine.
3. **License capacity available (404 / 409)** - Figo.
4. Insert the session row - Valens.
5. Increment the Redis count - Douce.
6. Publish `SessionRequested` to Kafka - Wilson.

## Responses added by this check
| Status | Meaning |
|---|---|
| 404 | College does not exist |
| 409 | College has no remaining license capacity |

Example 409 body:

    { "message": "Your college has no remaining license capacity for this tool" }

## How the active count is read
- First from the Redis cache (function `getCachedCount(collegeId)` from the Redis code).
- If Redis has no value, or is down, the service counts from PostgreSQL instead, so the check never fails because of the cache.

## Usage in index.js
    const { createLicenseCapacityService,
            CollegeNotFoundError,
            LicenseCapacityExceededError } = require("./licenseCapacity");

    const licenseCapacity = createLicenseCapacityService({
        pool,                       // shared pg pool
        getCachedCount              // from the Redis module (optional)
    });

    // inside POST /sessions, after the is_validated check:
    await licenseCapacity.assertCapacityAvailable(student.college_id);

    // in the catch block:
    if (error instanceof CollegeNotFoundError)
        return res.status(404).json({ message: "College not found" });
    if (error instanceof LicenseCapacityExceededError)
        return res.status(409).json({ message: "Your college has no remaining license capacity for this tool" });

Note: the student query must also select `college_id` (`SELECT id, student_id, college_id, is_validated ...`).

## Run the tests
    cd api
    node --test test/licenseCapacity.test.js
