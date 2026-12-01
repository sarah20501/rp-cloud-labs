
const test = require("node:test");
const assert = require("node:assert/strict");

const {
    createLicenseCapacityService,
    CollegeNotFoundError,
    LicenseCapacityExceededError
} = require("../src/licenseCapacity");

// Fake PostgreSQL pool for testing
function fakePool({ limit, active }) {
    const calls = [];

    return {
        calls,

        query: async (sql) => {
            calls.push(sql);

            if (sql.includes("FROM colleges")) {
                return {
                    rows: limit === undefined
                        ? []
                        : [{ license_capacity: limit }]
                };
            }

            return {
                rows: [{ active }]
            };
        }
    };
}

test("allows when cached count is below the limit (no DB count)", async () => {
    const pool = fakePool({ limit: 10 });

    const svc = createLicenseCapacityService({
        pool,
        getCachedCount: async () => 7
    });

    assert.equal(await svc.assertCapacityAvailable(1), 3);
    assert.equal(pool.calls.length, 1);
});

test("falls back to the database on cache miss", async () => {
    const pool = fakePool({ limit: 10, active: 4 });

    const svc = createLicenseCapacityService({
        pool,
        getCachedCount: async () => null
    });

    assert.equal(await svc.assertCapacityAvailable(1), 6);
});

test("falls back to the database when the cache throws", async () => {
    const pool = fakePool({ limit: 10, active: 9 });

    const svc = createLicenseCapacityService({
        pool,
        getCachedCount: async () => {
            throw new Error("redis down");
        }
    });

    assert.equal(await svc.assertCapacityAvailable(1), 1);
});

test("works with no cache provided", async () => {
    const pool = fakePool({ limit: 5, active: 0 });

    const svc = createLicenseCapacityService({ pool });

    assert.equal(await svc.assertCapacityAvailable(1), 5);
});

test("rejects when exactly at the limit", async () => {
    const svc = createLicenseCapacityService({
        pool: fakePool({ limit: 10, active: 10 })
    });

    await assert.rejects(
        () => svc.assertCapacityAvailable(1),
        LicenseCapacityExceededError
    );
});

test("rejects when over the limit", async () => {
    const svc = createLicenseCapacityService({
        pool: fakePool({ limit: 10 }),
        getCachedCount: async () => 12
    });

    await assert.rejects(
        () => svc.assertCapacityAvailable(1),
        LicenseCapacityExceededError
    );
});

test("rejects when the limit is 0 (default for new colleges)", async () => {
    const svc = createLicenseCapacityService({
        pool: fakePool({ limit: 0, active: 0 })
    });

    await assert.rejects(
        () => svc.assertCapacityAvailable(1),
        LicenseCapacityExceededError
    );
});

test("unknown college throws CollegeNotFoundError", async () => {
    const svc = createLicenseCapacityService({
        pool: fakePool({})
    });

    await assert.rejects(
        () => svc.assertCapacityAvailable(99),
        CollegeNotFoundError
    );
});

test("falls back to database when cached count is invalid", async () => {
    const pool = fakePool({ limit: 10, active: 10 });

    const svc = createLicenseCapacityService({
        pool,
        getCachedCount: async () => "invalid"
    });

    await assert.rejects(
        () => svc.assertCapacityAvailable(1),
        LicenseCapacityExceededError
    );

    assert.equal(pool.calls.length, 2);
});
