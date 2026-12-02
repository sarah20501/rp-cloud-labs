
const test = require("node:test");
const assert = require("node:assert/strict");
const { createApp } = require("../src/index");

const college = "RP Karongi College";

// Fake database for testing
function createFakePool(student) {
    const calls = [];

    async function query(sql, values) {
        calls.push({ sql, values });

        if (["BEGIN", "COMMIT", "ROLLBACK"].includes(sql)) {
            return { rows: [] };
        }
        if (sql.includes("COUNT(*)")) {
            return { rows: [{ active: 0 }] };
        }
        if (sql.includes("FROM students")) {
            return {
                rows: student
                    ? [{ college_id: 1, college_name: college, license_capacity: 5, ...student }]
                    : []
            };
        }
        if (sql.includes("SELECT license_capacity FROM colleges")) {
            return { rows: [{ license_capacity: 5 }] };
        }
        if (sql.includes("SELECT college_name FROM colleges")) {
            return { rows: [{ college_name: college }] };
        }
        if (sql.includes("INSERT INTO tool_sessions")) {
            return {
                rows: [{ id: 1, student_id: 10, tool_name: "Computer", status: "PENDING" }]
            };
        }

        throw new Error("Unexpected database query");
    }

    return {
        calls,
        query,
        async connect() {
            return { query, release() {} };
        }
    };
}

// Fake Redis and Kafka
const fakeServices = {
    redisClient: {
        async get() { return null; },
        async eval() { return 1; },
        async del() { return 1; }
    },
    async publishSessionRequested() {}
};

// Helper to send HTTP requests
async function requestSession(pool, body) {
    const app = createApp(pool, fakeServices);

    const server = app.listen(0, "127.0.0.1");

    await new Promise(resolve => server.once("listening", resolve));

    try {
        const response = await fetch(
            `http://127.0.0.1:${server.address().port}/sessions`,
            {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body)
            }
        );

        return {
            status: response.status,
            body: await response.json(),
            calls: pool.calls
        };
    } finally {
        await new Promise(resolve => server.close(resolve));
    }
}

test("TC01: accepts a validated student", async () => {
    const pool = createFakePool({
        id: 10,
        student_id: "STU001",
        is_validated: true
    });

    const result = await requestSession(pool, {
        studentId: "STU001",
        college,
        tool: "Computer"
    });

    assert.equal(result.status, 201);
    assert.equal(result.body.message, "Tool session request created successfully");
    assert.ok(result.calls.some(c => c.sql.includes("INSERT INTO tool_sessions")));
    assert.ok(result.calls.some(c => c.sql === "COMMIT"));
});

test("TC02: rejects an unvalidated student", async () => {
    const pool = createFakePool({
        id: 11,
        student_id: "STU002",
        is_validated: false
    });

    const result = await requestSession(pool, {
        studentId: "STU002",
        college,
        tool: "Computer"
    });

    assert.equal(result.status, 403);
    assert.equal(result.body.message, "Student account is not validated");
    assert.equal(result.calls.length, 3);
    assert.equal(result.calls[2].sql, "ROLLBACK");
});

test("TC03: rejects a student who does not exist", async () => {
    const pool = createFakePool(null);

    const result = await requestSession(pool, {
        studentId: "UNKNOWN",
        college,
        tool: "Computer"
    });

    assert.equal(result.status, 404);
    assert.equal(result.calls.length, 3);
    assert.equal(result.calls[2].sql, "ROLLBACK");
});

test("TC04: rejects a student from the wrong college", async () => {
    const pool = createFakePool(null);

    const result = await requestSession(pool, {
        studentId: "STU001",
        college: "Wrong College",
        tool: "Computer"
    });

    assert.equal(result.status, 404);
});

test("TC05: rejects a request with missing student ID", async () => {
    const pool = createFakePool(null);

    const result = await requestSession(pool, {
        college,
        tool: "Computer"
    });

    assert.equal(result.status, 400);
    assert.equal(result.calls.length, 0);
});

test("TC06: rejects a request with missing tool", async () => {
    const pool = createFakePool(null);

    const result = await requestSession(pool, {
        studentId: "STU001",
        college
    });

    assert.equal(result.status, 400);
    assert.equal(result.calls.length, 0);
});

test("TC07: handles a database error", async () => {
    const pool = {
        async connect() {
            throw new Error("Database unavailable");
        }
    };

    const result = await requestSession(pool, {
        studentId: "STU001",
        college,
        tool: "Computer"
    });

    assert.equal(result.status, 500);
    assert.equal(result.body.message, "Failed to create tool session request");
});
