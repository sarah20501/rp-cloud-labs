// License-capacity check for POST /sessions
// Author: Iyaremye Levis Figo (Backend Developer - License Capacity)
//
// Rule: a student can request a tool session only if their college still has
// free licence seats, i.e.  activeSessions < colleges.license_capacity.
//
// "Active" sessions are those that hold a seat: status PENDING or APPROVED
// (REJECTED sessions do not use a licence).
//
// The active count is read from a cache (Redis, built by the Redis developer)
// when available. On a cache miss, or if Redis is down, we fall back to the
// database so the check never fails just because of the cache.

class CollegeNotFoundError extends Error {
    constructor(collegeId) {
        super(`College ${collegeId} not found`);
        this.name = "CollegeNotFoundError";
        this.collegeId = collegeId;
    }
}

class LicenseCapacityExceededError extends Error {
    constructor(collegeId, licenseCapacity) {
        super(`College ${collegeId} has no remaining license capacity (limit ${licenseCapacity})`);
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

/**
 * @param {object}   deps
 * @param {object}   deps.pool            pg Pool (the shared one from db.js)
 * @param {function} [deps.getCachedCount] async (collegeId) => number | null
 *                                         provided by the Redis code; null = cache miss
 */
function createLicenseCapacityService({ pool, getCachedCount }) {
    async function readActiveCount(collegeId) {
        if (getCachedCount) {
            try {
                const cached = await getCachedCount(collegeId);
                if (cached !== null && cached !== undefined) return Number(cached);
            } catch (err) {
                console.error("Cache read failed, falling back to database:", err.message);
            }
        }
        const { rows } = await pool.query(COUNT_ACTIVE_SQL, [collegeId]);
        return rows[0].active;
    }

    /**
     * Throws CollegeNotFoundError or LicenseCapacityExceededError.
     * @returns {Promise<number>} seats still free (> 0)
     */
    async function assertCapacityAvailable(collegeId) {
        const { rows } = await pool.query(
            "SELECT license_capacity FROM colleges WHERE id = $1",
            [collegeId]
        );
        if (rows.length === 0) throw new CollegeNotFoundError(collegeId);

        const limit = rows[0].license_capacity;
        const active = await readActiveCount(collegeId);
        const remaining = limit - active;

        if (remaining <= 0) throw new LicenseCapacityExceededError(collegeId, limit);
        return remaining;
    }

    return { assertCapacityAvailable };
}

module.exports = {
    createLicenseCapacityService,
    CollegeNotFoundError,
    LicenseCapacityExceededError
};
