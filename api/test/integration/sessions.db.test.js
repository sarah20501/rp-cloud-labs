
// Integration tests: POST /sessions against a real (test) PostgreSQL database.
// Owner: Usengimana Valens (Database Testing Engineer)
//
// What it does: starts the real API as a child process pointed at the
// test database, sends real HTTP requests, and checks the database rows.
//
// Requirements:
// PostgreSQL with Flyway migrations V1-V3 applied.
// Redis must be running.
// Kafka is skipped during these database integration tests.
//
// Environment variables:
// DB_HOST=localhost
// DB_PORT=5433
// DB_NAME=rp_cloud_labs_test
// DB_USER=rp_user
// DB_PASSWORD=rp_password
//
// Run from project root:
// node --test api/test/integration/sessions.db.test.js

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { Pool } = require("pg");

const PORT = process.env.TEST_PORT || "3101";
const BASE = `http://127.0.0.1:${PORT}`;

const DB_ENV = {
    DB_HOST: process.env.DB_HOST || "localhost",
    DB_PORT: process.env.DB_PORT || "5433",
    DB_NAME: process.env.DB_NAME || "rp_cloud_labs_test",
    DB_USER: process.env.DB_USER || "rp_user",
    DB_PASSWORD: process.env.DB_PASSWORD || "rp_password"
};

const SEED_SQL = path.join(
    __dirname,
    "../../../database/test/test-data.sql"
);

const CLEANUP_SQL = path.join(
    __dirname,
    "../../../database/test/cleanup-test-data.sql"
);

let pool;
let server;

async function waitForServer() {
    for (let i = 0; i < 40; i++) {
        try {
            const response = await fetch(`${BASE}/health`);

            if (response.ok) {
                return;
            }
        } catch (_) {
            // API is not ready yet.
        }

        await new Promise((resolve) => setTimeout(resolve, 250));
    }

    throw new Error("API did not start in time");
}

async function runSqlFile(file) {
    const sql = fs.readFileSync(file, "utf8");
    await pool.query(sql);
}

async function postSession(body) {
    const response = await fetch(`${BASE}/sessions`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(body)
    });

    return {
        status: response.status,
        body: await response.json()
    };
}

async function countSessions(studentCode) {
    const result = await pool.query(
        `SELECT COUNT(*)::int AS n
         FROM tool_sessions ts
         JOIN students s ON s.id = ts.student_id
         WHERE s.student_id = $1`,
        [studentCode]
    );

    return result.rows[0].n;
}

// Start the test database connection and API server.
test.before(async () => {
    pool = new Pool({
        host: DB_ENV.DB_HOST,
        port: Number(DB_ENV.DB_PORT),
        database: DB_ENV.DB_NAME,
        user: DB_ENV.DB_USER,
        password: DB_ENV.DB_PASSWORD
    });

    // Remove old test records and insert fresh test data.
    await runSqlFile(CLEANUP_SQL);
    await runSqlFile(SEED_SQL);

    // Start the API with Kafka disabled for this database test.
    server = spawn(
        process.execPath,
        ["src/index.js"],
        {
            cwd: path.join(__dirname, "../.."),
            env: {
                ...process.env,
                ...DB_ENV,
                PORT,
                SKIP_KAFKA: "true"
            },
            stdio: "inherit"
        }
    );

    await waitForServer();
});

// Stop the API and clean up test data.
test.after(async () => {
    if (server) {
        server.kill();
    }

    if (pool) {
        try {
            await runSqlFile(CLEANUP_SQL);
        } finally {
            await pool.end();
        }
    }
});

// ---------- Successful session insertion ----------

test("DB-01: valid request returns 201 and inserts exactly one PENDING session row", async () => {
    const before = await countSessions("TEST-VALID-001");

    const response = await postSession({
        studentId: "TEST-VALID-001",
        college: "TEST-COLLEGE-A",
        tool: "IDE"
    });

    assert.equal(response.status, 201);
    assert.equal(response.body.session.tool_name, "IDE");
    assert.equal(response.body.session.status, "PENDING");
    assert.equal(
        await countSessions("TEST-VALID-001"),
        before + 1
    );
});

test("DB-02: inserted row is linked to the correct student and has a timestamp", async () => {
    const response = await postSession({
        studentId: "TEST-VALID-001",
        college: "TEST-COLLEGE-A",
        tool: "ArchiCAD"
    });

    assert.equal(response.status, 201);

    const result = await pool.query(
        `SELECT ts.tool_name, ts.requested_at, s.student_id
         FROM tool_sessions ts
         JOIN students s ON s.id = ts.student_id
         WHERE ts.id = $1`,
        [response.body.session.id]
    );

    assert.equal(result.rows.length, 1);
    assert.equal(result.rows[0].student_id, "TEST-VALID-001");
    assert.equal(result.rows[0].tool_name, "ArchiCAD");
    assert.ok(result.rows[0].requested_at instanceof Date);
});

test("DB-03: two requests create two separate rows with different IDs", async () => {
    const first = await postSession({
        studentId: "TEST-VALID-001",
        college: "TEST-COLLEGE-A",
        tool: "IDE"
    });

    const second = await postSession({
        studentId: "TEST-VALID-001",
        college: "TEST-COLLEGE-A",
        tool: "IDE"
    });

    assert.equal(first.status, 201);
    assert.equal(second.status, 201);
    assert.notEqual(
        first.body.session.id,
        second.body.session.id
    );
});

// ---------- Failed requests must not write anything ----------

test("DB-04: missing field returns 400 and inserts nothing", async () => {
    const before = await countSessions("TEST-VALID-001");

    const response = await postSession({
        studentId: "TEST-VALID-001",
        college: "TEST-COLLEGE-A"
    });

    assert.equal(response.status, 400);
    assert.equal(
        await countSessions("TEST-VALID-001"),
        before
    );
});

test("DB-05: unknown student returns 404 and inserts nothing", async () => {
    const before = await pool.query(
        "SELECT COUNT(*)::int AS n FROM tool_sessions"
    );

    const response = await postSession({
        studentId: "TEST-DOES-NOT-EXIST",
        college: "TEST-COLLEGE-A",
        tool: "IDE"
    });

    const after = await pool.query(
        "SELECT COUNT(*)::int AS n FROM tool_sessions"
    );

    assert.equal(response.status, 404);
    assert.equal(after.rows[0].n, before.rows[0].n);
});

test("DB-06: student in a different college returns 404 and inserts nothing", async () => {
    const before = await countSessions("TEST-VALID-001");

    const response = await postSession({
        studentId: "TEST-VALID-001",
        college: "TEST-COLLEGE-B",
        tool: "IDE"
    });

    assert.equal(response.status, 404);
    assert.equal(
        await countSessions("TEST-VALID-001"),
        before
    );
});

test("DB-07: unvalidated student returns 403 and inserts nothing", async () => {
    const before = await countSessions("TEST-UNVALID-001");

    const response = await postSession({
        studentId: "TEST-UNVALID-001",
        college: "TEST-COLLEGE-A",
        tool: "IDE"
    });

    assert.equal(response.status, 403);
    assert.equal(
        await countSessions("TEST-UNVALID-001"),
        before
    );
});

// ---------- Database consistency constraints ----------

test("DB-08: database rejects a session for a nonexistent student", async () => {
    await assert.rejects(
        () => pool.query(
            "INSERT INTO tool_sessions (student_id, tool_name) VALUES (999999999, 'IDE')"
        ),
        /foreign key|violates/i
    );
});

test("DB-09: database rejects an invalid session status", async () => {
    const result = await pool.query(
        "SELECT id FROM students WHERE student_id = 'TEST-VALID-001'"
    );

    await assert.rejects(
        () => pool.query(
            `INSERT INTO tool_sessions (student_id, tool_name, status)
             VALUES ($1, 'IDE', 'BROKEN')`,
            [result.rows[0].id]
        ),
        /check constraint|violates/i
    );
});

test("DB-10: database rejects a duplicate student ID", async () => {
    const result = await pool.query(
        "SELECT college_id FROM students WHERE student_id = 'TEST-VALID-001'"
    );

    await assert.rejects(
        () => pool.query(
            `INSERT INTO students (student_id, full_name, college_id)
             VALUES ('TEST-VALID-001', 'Duplicate', $1)`,
            [result.rows[0].college_id]
        ),
        /unique|duplicate/i
    );
});

test("DB-11: no student is left without a valid college", async () => {
    const result = await pool.query(
        `SELECT COUNT(*)::int AS n
         FROM students s
         LEFT JOIN colleges c ON c.id = s.college_id
         WHERE c.id IS NULL`
    );

    assert.equal(result.rows[0].n, 0);
});
