# Equivalence Partitioning - College License Capacity

**Owner:** Iyaremye Levis Figo (License Capacity Testing Engineer)
**Feature under test:** `POST /sessions` - college license-capacity check (`api/src/licenseCapacity.js`)
**Requirement:** each college license allows between **5 and 100** concurrent sessions.

## Idea
Instead of testing every number from 0 to infinity, split the possible capacity values into groups (partitions) where the system should behave the same way. One representative value from each group is enough, because if it works for one value in the group it is expected to work for all of them.

## Partitions for the license capacity value

| ID | Partition | Range | Valid / Invalid | Why | Representative test value |
|---|---|---|---|---|---|
| EP1 | Capacity below the minimum | 0 to 4 (and negatives) | Invalid | A license below 5 is outside the allowed range; a college with 0 (the default for a new college) must get no sessions | 0 (also 2) |
| EP2 | Capacity within the allowed range | 5 to 100 | Valid | The licensed range from the requirement | 50 |
| EP3 | Capacity above the maximum | 101 and above | Invalid | A license above 100 is outside the allowed range | 150 |
| EP4 | Non-numeric / missing capacity | text, null | Invalid | Not a number, so no capacity can be calculated | null |

## Partitions for the active-session count (against a valid capacity of 50)

| ID | Partition | Range | Expected result of POST /sessions | Representative value |
|---|---|---|---|---|
| EP5 | Seats still free | 0 to 49 active | Allowed (passes the capacity check) | 10 |
| EP6 | No seats free | 50 or more active | Rejected, HTTP 409 | 60 |

## Expected behaviour per partition

| Partition | Expected result |
|---|---|
| EP1 | Rejected - no seats available (409) |
| EP2 | Allowed while active sessions < capacity |
| EP3 | Invalid configuration - must be rejected when the college is set up (see finding below) |
| EP4 | Invalid configuration - rejected when the college is set up |
| EP5 | Allowed |
| EP6 | Rejected (409) |

## Finding to report to the team
The database currently only enforces `license_capacity >= 0` (Flyway V2). It does **not** stop a capacity above 100, so EP3 is not blocked by the system. Recommendation for the database owner: add `CHECK (license_capacity = 0 OR license_capacity BETWEEN 5 AND 100)`. EP3 is therefore documented but not automated until that rule exists.

## Automated tests
`api/test/capacityPartitions.test.js` automates EP1, EP2, EP5 and EP6 (one representative per partition) against the real capacity-check code.
Run: `cd api && node --test test/capacityPartitions.test.js`

| Partition | Test name in the file |
|---|---|
| EP1 | EP1: capacity below minimum (0) is rejected |
| EP2 + EP5 | EP2/EP5: valid capacity (50) with free seats is allowed |
| EP6 | EP6: valid capacity (50) with no free seats is rejected |
| EP2 | EP2: valid capacity at both ends of the range (5 and 100) works the same way |
