
// Integration tests: POST /sessions against a real (test) PostgreSQL database.
// Owner: Usengimana Valens (Database Testing Engineer)
//
// What it does: starts the real API (src/index.js) as a child process pointed at the
// test database, sends real HTTP requests, and checks the rows in the database.
//
// Requirements: PostgreSQL with the Flyway migrations V1-V3 already applied
// (in CI and locally: `docker compose up -d db` then `docker compose run --rm flyway`).
//
// Environment variables:
//   DB_HOST=localhost DB_PORT=5432 DB_NAME=rp_cloud_labs DB_USER=rp_user DB_PASSWORD=rp_password
//
// Run: cd api && node --test test/integration/sessions.db.test.js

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
    DB_PORT: process.env.DB_PORT || "5432",
    DB_NAME: process.env.DB_NAME || "rp_cloud_labs",
    DB_USER: process.env.DB_USER || "rp_user",
    DB_PASSWORD: process.env.DB_PASSWORD || "rp_password"
};

const SEED_SQL = path.join(__dirname, "../../../database/test/test-data.sql");
const CLEANUP_SQL = path.join(__dirname, "../../../database/test/cleanup-test-data.sql");

let pool;
let server;

async function waitForServer() {
    for (let i = 0; i < 40; i++) {
        try {
            const res = await fetch(`${BASE}/health`);
            if (res.ok) return;
        } catch (_) {
            // API is not ready yet.
        }

        await new Promise((r) => setTimeout(r, 250));
    }

    throw new Error("API did not start in time");
}

async function runSqlFile(file) {
    await pool.query(fs.readFileSync(file, "utf8"));
}

async function postSession(body) {
    const res = await fetch(`${BASE}/sessions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
    });

    return {
        status: res.status,
        body: await res.json()
    };
}

async function countSessions(studentCode) {
    const { rows } = await pool.query(
        `SELECT COUNT(*)::int AS n
         FROM tool_sessions ts
         JOIN students s ON s.id = ts.student_id
         WHERE s.student_id = $1`,
        [studentCode]
    );

    return rows[0].n;
}

test.before(async () => {
    pool = new Pool({
        host: DB_ENV.DB_HOST,
        port: Number(DB_ENV.DB_PORT),
        database: DB_ENV.DB_NAME,
        user: DB_ENV.DB_USER,
        password: DB_ENV.DB_PASSWORD
    });

    await runSqlFile(CLEANUP_SQL);
    await runSqlFile(SEED_SQL);

    // Start the real API with Kafka disabled for database integration tests.
    server = spawn(process.execPath, ["src/index.js"], {
        cwd: path.join(__dirname, "../.."),
        env: {
            ...process.env,
            ...DB_ENV,
            PORT,
            SKIP_KAFKA: "true"
        },
        stdio: "inherit"
    });

    await waitForServer();
});

test.after(async () => {
    if (server) {
        server.kill();
    }

    if (pool) {
        await runSqlFile(CLEANUP_SQL);
        await pool.end();
    }
});

// ---------- Successful session insertion ----------

test("DB-01: valid request returns 201 and inserts exactly one PENDING session row", async () => {
    const before = await countSessions("TEST-VALID-001");

    const res = await postSession({
        studentId: "TEST-VALID-001",
        college: "TEST-COLLEGE-A",
        tool: "IDE"
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.session.tool_name, "IDE");
    assert.equal(res.body.session.status, "PENDING");
    assert.equal(await countSessions("TEST-VALID-001"), before + 1);
});

test("DB-02: the inserted row is linked to the correct student and has a timestamp", async () => {
    const res = await postSession({
        studentId: "TEST-VALID-001",
        college: "TEST-COLLEGE-A",
        tool: "ArchiCAD"
    });

    const { rows } = await pool.query(
        `SELECT ts.tool_name, ts.requested_at, s.student_id
         FROM tool_sessions ts
         JOIN students s ON s.id = ts.student_id
         WHERE ts.id = $1`,
        [res.body.session.id]
    );

    assert.equal(rows.length, 1);
    assert.equal(rows[0].student_id, "TEST-VALID-001");
    assert.equal(rows[0].tool_name, "ArchiCAD");
    assert.ok(rows[0].requested_at instanceof Date);
});

test("DB-03: two requests create two separate rows with different IDs", async () => {
    const a = await postSession({
        studentId: "TEST-VALID-001",
        college: "TEST-COLLEGE-A",
        tool: "IDE"
    });

    const b = await postSession({
        studentId: "TEST-VALID-001",
        college: "TEST-COLLEGE-A",
        tool: "IDE"
    });

    assert.notEqual(a.body.session.id, b.body.session.id);
});

// ---------- Failed requests must not write anything ----------

test("DB-04: missing field returns 400 and inserts nothing", async () => {
    const before = await countSessions("TEST-VALID-001");

    const res = await postSession({
        studentId: "TEST-VALID-001",
        college: "TEST-COLLEGE-A"
    });

    assert.equal(res.status, 400);
    assert.equal(await countSessions("TEST-VALID-001"), before);
});

test("DB-05: unknown student returns 404 and inserts nothing", async () => {
    const { rows: b } = await pool.query(
        "SELECT COUNT(*)::int AS n FROM tool_sessions"
    );

    const res = await postSession({
        studentId: "TEST-DOES-NOT-EXIST",
        college: "TEST-COLLEGE-A",
        tool: "IDE"
    });

    const { rows: a } = await pool.query(
        "SELECT COUNT(*)::int AS n FROM tool_sessions"
    );

    assert.equal(res.status, 404);
    assert.equal(a[0].n, b[0].n);
});

test("DB-06: student in a different college returns 404 and inserts nothing", async () => {
    const before = await countSessions("TEST-VALID-001");

    const res = await postSession({
        studentId: "TEST-VALID-001",
        college: "TEST-COLLEGE-B",
        tool: "IDE"
    });

    assert.equal(res.status, 404);
    assert.equal(await countSessions("TEST-VALID-001"), before);
});

test("DB-07: unvalidated student returns 403 and inserts nothing", async () => {
    const before = await countSessions("TEST-UNVALID-001");

    const res = await postSession({
        studentId: "TEST-UNVALID-001",
        college: "TEST-COLLEGE-A",
        tool: "IDE"
    });

    assert.equal(res.status, 403);
    assert.equal(await countSessions("TEST-UNVALID-001"), before);
});

// ---------- Database consistency (rules enforced by the schema itself) ----------

test("DB-08: database rejects a session for a student that does not exist (foreign key)", async () => {
    await assert.rejects(
        () => pool.query(
            "INSERT INTO tool_sessions (student_id, tool_name) VALUES (999999999, 'IDE')"
        ),
        /foreign key|violates/i
    );
});

test("DB-09: database rejects an invalid session status (check constraint)", async () => {
    const { rows } = await pool.query(
        "SELECT id FROM students WHERE student_id = 'TEST-VALID-001'"
    );

    await assert.rejects(
        () => pool.query(
            "INSERT INTO tool_sessions (student_id, tool_name, status) VALUES ($1, 'IDE', 'BROKEN')",
            [rows[0].id]
        ),
        /check constraint|violates/i
    );
});

test("DB-10: database rejects a duplicate student ID (unique constraint)", async () => {
    const { rows } = await pool.query(
        "SELECT college_id FROM students WHERE student_id = 'TEST-VALID-001'"
    );

    await assert.rejects(
        () => pool.query(
            "INSERT INTO students (student_id, full_name, college_id) VALUES ('TEST-VALID-001', 'Duplicate', $1)",
            [rows[0].college_id]
        ),
        /unique|duplicate/i
    );
});

test("DB-11: no student is left without a valid college (referential integrity)", async () => {
    const { rows } = await pool.query(
        `SELECT COUNT(*)::int AS n
         FROM students s
         LEFT JOIN colleges c ON c.id = s.college_id
         WHERE c.id IS NULL`
    );

    assert.equal(rows[0].n, 0);
});
