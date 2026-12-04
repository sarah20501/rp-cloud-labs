// Equivalence-partition tests for the college license-capacity check
// Author: Iyaremye Levis Figo (License Capacity Testing Engineer)
// See docs/testing/equivalence-partitioning.md
const test = require("node:test");
const assert = require("node:assert/strict");
const {
    createLicenseCapacityService,
    LicenseCapacityExceededError
} = require("../src/licenseCapacity");

function poolWith(limit, active) {
    return {
        query: async (sql) =>
            sql.includes("FROM colleges")
                ? { rows: [{ license_capacity: limit }] }
                : { rows: [{ active }] }
    };
}

test("EP1: capacity below minimum (0) is rejected", async () => {
    const svc = createLicenseCapacityService({ pool: poolWith(0, 0) });
    await assert.rejects(() => svc.assertCapacityAvailable(1), LicenseCapacityExceededError);
});

test("EP1: capacity below minimum (2) with its seats used is rejected", async () => {
    const svc = createLicenseCapacityService({ pool: poolWith(2, 2) });
    await assert.rejects(() => svc.assertCapacityAvailable(1), LicenseCapacityExceededError);
});

test("EP2/EP5: valid capacity (50) with free seats is allowed", async () => {
    const svc = createLicenseCapacityService({ pool: poolWith(50, 10) });
    assert.equal(await svc.assertCapacityAvailable(1), 40);
});

test("EP6: valid capacity (50) with no free seats is rejected", async () => {
    const svc = createLicenseCapacityService({ pool: poolWith(50, 60) });
    await assert.rejects(() => svc.assertCapacityAvailable(1), LicenseCapacityExceededError);
});

test("EP2: valid capacity at both ends of the range (5 and 100) works the same way", async () => {
    const low = createLicenseCapacityService({ pool: poolWith(5, 1) });
    const high = createLicenseCapacityService({ pool: poolWith(100, 1) });
    assert.equal(await low.assertCapacityAvailable(1), 4);
    assert.equal(await high.assertCapacityAvailable(1), 99);
});
