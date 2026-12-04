// License-capacity check for POST /sessions
// Author: Iyaremye Levis Figo (Backend Developer - License Capacity)
//
// Rule: a student can request a tool session only if their college still has
// free licence seats, i.e. activeSessions < colleges.license_capacity.
//
// Active sessions are those that hold a seat: PENDING or APPROVED.
// REJECTED sessions do not use a licence.
//
// The active count is read from Redis when available. On a cache miss,
// invalid cache value, or Redis failure, we fall back to PostgreSQL.
class CollegeNotFoundError extends Error {
    constructor(collegeId) {
        super(`College ${collegeId} not found`);
        this.name = "CollegeNotFoundError";
        this.collegeId = collegeId;
    }
}

class LicenseCapacityExceededError extends Error {
    constructor(collegeId, licenseCapacity) {
        super(
            `College ${collegeId} has no remaining license capacity (limit ${licenseCapacity})`
        );
        this.name = "LicenseCapacityExceededError";
        this.collegeId = collegeId;
        this.licenseCapacity = licenseCapacity;
    }
}

const COUNT_ACTIVE_SQL = `
    SELECT COUNT(*)::int AS active
    FROM tool_sessions ts
    JOIN students s ON s.id = ts.student_id
    WHERE s.college_id = $1
      AND ts.status IN ('PENDING', 'APPROVED')`;

function createLicenseCapacityService({ pool, getCachedCount }) {
    async function readActiveCount(collegeId) {
        if (getCachedCount) {
            try {
                const cached = await getCachedCount(collegeId);

                if (cached !== null && cached !== undefined) {
                    const cachedCount = Number(cached);

                    if (
                        String(cached).trim() !== "" &&
                        Number.isSafeInteger(cachedCount) &&
                        cachedCount >= 0
                    ) {
                        return cachedCount;
                    }

                    console.warn(
                        "Invalid cached active count, falling back to database"
                    );
                }
            } catch (err) {
                console.error(
                    "Cache read failed, falling back to database:",
                    err.message
                );
            }
        }

        const { rows } = await pool.query(COUNT_ACTIVE_SQL, [collegeId]);
        return rows[0].active;
    }

    async function assertCapacityAvailable(collegeId) {
        const { rows } = await pool.query(
            "SELECT license_capacity FROM colleges WHERE id = $1",
            [collegeId]
        );

        if (rows.length === 0) {
            throw new CollegeNotFoundError(collegeId);
        }

        const limit = rows[0].license_capacity;
        const active = await readActiveCount(collegeId);
        const remaining = limit - active;

        if (remaining <= 0) {
            throw new LicenseCapacityExceededError(collegeId, limit);
        }

        return remaining;
    }

    return { assertCapacityAvailable };
}

module.exports = {
    createLicenseCapacityService,
    CollegeNotFoundError,
    LicenseCapacityExceededError
};
