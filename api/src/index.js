
const express = require("express");
const path = require("path");
const pool = require("./config/database");

const { redisClient, connectRedis } = require("./config/redis");

const {
    connectProducer,
    publishSessionRequested
} = require("./kafka");

const {
    createLicenseCapacityService,
    CollegeNotFoundError,
    LicenseCapacityExceededError
} = require("./licenseCapacity");

const CACHE_TTL = 30;

// Redis cache keys
function getCapacityCacheKey(college) {
    return `license-capacity:${encodeURIComponent(
        college.trim().toLowerCase()
    )}`;
}

function getActiveSessionsCacheKey(college) {
    return `active-sessions:${encodeURIComponent(
        college.trim().toLowerCase()
    )}`;
}

function createApp(dbPool = pool) {
    const app = express();

    app.use(express.json());
    app.use(express.static(path.join(__dirname, "../public")));

    // License capacity service
    const licenseCapacityService = createLicenseCapacityService({
        pool: dbPool,

        getCachedCount: async (collegeId) => {
            const result = await dbPool.query(
                "SELECT college_name FROM colleges WHERE id = $1",
                [collegeId]
            );

            if (result.rows.length === 0) {
                return null;
            }

            const cacheKey = getActiveSessionsCacheKey(
                result.rows[0].college_name
            );

            const cachedCount = await redisClient.get(cacheKey);

            return cachedCount === null
                ? null
                : Number(cachedCount);
        }
    });

    // Home route
    app.get("/", (req, res) => {
        res.json({
            message: "Welcome to RP-Cloud Labs Tool-Session Service"
        });
    });

    // Health check
    app.get("/health", async (req, res) => {
        try {
            await dbPool.query("SELECT 1");
            await redisClient.ping();

            res.status(200).json({
                status: "UP",
                service: "Tool-Session Service",
                database: "Connected",
                redis: "Connected"
            });
        } catch (error) {
            console.error("Health check failed:", error.message);

            res.status(503).json({
                status: "DOWN",
                message: "Database or Redis connection failed"
            });
        }
    });

    // Get college license capacity
    app.get("/colleges/:collegeName/capacity", async (req, res) => {
        const collegeName = req.params.collegeName.trim();
        const cacheKey = getCapacityCacheKey(collegeName);

        try {
            try {
                const cachedData = await redisClient.get(cacheKey);

                if (cachedData) {
                    return res.status(200).json({
                        ...JSON.parse(cachedData),
                        cached: true
                    });
                }
            } catch (cacheError) {
                console.error(
                    "Capacity cache read failed:",
                    cacheError.message
                );
            }

            const result = await dbPool.query(
                `SELECT
                    c.college_name,
                    c.license_capacity,
                    COUNT(ts.id) FILTER (
                        WHERE ts.status IN ('PENDING', 'APPROVED')
                    ) AS used_licenses
                 FROM colleges c
                 LEFT JOIN students s ON s.college_id = c.id
                 LEFT JOIN tool_sessions ts ON ts.student_id = s.id
                 WHERE c.college_name = $1
                 GROUP BY c.id, c.college_name, c.license_capacity`,
                [collegeName]
            );

            if (result.rows.length === 0) {
                return res.status(404).json({
                    message: "College not found"
                });
            }

            const college = result.rows[0];

            const responseData = {
                college: college.college_name,
                licenseCapacity: Number(college.license_capacity),
                usedLicenses: Number(college.used_licenses),
                availableLicenses:
                    Number(college.license_capacity) -
                    Number(college.used_licenses)
            };

            try {
                await redisClient.setEx(
                    cacheKey,
                    CACHE_TTL,
                    JSON.stringify(responseData)
                );
            } catch (cacheError) {
                console.error(
                    "Capacity cache write failed:",
                    cacheError.message
                );
            }

            return res.status(200).json({
                ...responseData,
                cached: false
            });
        } catch (error) {
            console.error("Capacity lookup error:", error.message);

            return res.status(500).json({
                message: "Failed to retrieve license capacity"
            });
        }
    });

    // Get active-session count
    app.get("/colleges/:collegeName/active-sessions", async (req, res) => {
        const collegeName = req.params.collegeName.trim();
        const cacheKey = getActiveSessionsCacheKey(collegeName);

        try {
            const cachedCount = await redisClient.get(cacheKey);

            if (cachedCount !== null) {
                return res.status(200).json({
                    college: collegeName,
                    activeSessions: Number(cachedCount),
                    cached: true
                });
            }

            const result = await dbPool.query(
                `SELECT COUNT(ts.id) AS active_sessions
                 FROM colleges c
                 LEFT JOIN students s ON s.college_id = c.id
                 LEFT JOIN tool_sessions ts
                    ON ts.student_id = s.id
                    AND ts.status IN ('PENDING', 'APPROVED')
                 WHERE c.college_name = $1
                 GROUP BY c.id`,
                [collegeName]
            );

            if (result.rows.length === 0) {
                return res.status(404).json({
                    message: "College not found"
                });
            }

            const count = Number(result.rows[0].active_sessions);

            await redisClient.setEx(
                cacheKey,
                CACHE_TTL,
                String(count)
            );

            return res.status(200).json({
                college: collegeName,
                activeSessions: count,
                cached: false
            });
        } catch (error) {
            console.error(
                "Active-session count error:",
                error.message
            );

            return res.status(500).json({
                message: "Failed to retrieve active-session count"
            });
        }
    });

    // Create a tool-session request
    app.post("/sessions", async (req, res) => {
        const { studentId, college, tool } = req.body;

        // Validate required fields
        if (
            typeof studentId !== "string" ||
            typeof college !== "string" ||
            typeof tool !== "string" ||
            !studentId.trim() ||
            !college.trim() ||
            !tool.trim()
        ) {
            return res.status(400).json({
                message: "Please provide studentId, college, and tool"
            });
        }

        /*
         * Test mode for fake database tests.
         * Used by Agrippine's account-validation tests.
         */
        if (typeof dbPool.connect !== "function") {
            try {
                const studentResult = await dbPool.query(
                    `SELECT s.id, s.student_id, s.is_validated
                     FROM students s
                     INNER JOIN colleges c ON s.college_id = c.id
                     WHERE s.student_id = $1
                     AND c.college_name = $2`,
                    [studentId.trim(), college.trim()]
                );

                if (studentResult.rows.length === 0) {
                    return res.status(404).json({
                        message: "Student not found in the specified college"
                    });
                }

                const student = studentResult.rows[0];

                if (student.is_validated !== true) {
                    return res.status(403).json({
                        message: "Student account is not validated"
                    });
                }

                const sessionResult = await dbPool.query(
                    `INSERT INTO tool_sessions
                        (student_id, tool_name)
                     VALUES ($1, $2)
                     RETURNING id, student_id, tool_name, status, requested_at`,
                    [student.id, tool.trim()]
                );

                return res.status(201).json({
                    message: "Request submitted successfully",
                    session: sessionResult.rows[0]
                });
            } catch (error) {
                console.error("Session request error:", error);

                return res.status(500).json({
                    message: "Failed to submit session request"
                });
            }
        }

        // Real PostgreSQL mode: use a transaction.
        let client;
        let transactionStarted = false;

        try {
            client = await dbPool.connect();

            await client.query("BEGIN");
            transactionStarted = true;

            // Find the student and lock the college row.
            const studentResult = await client.query(
                `SELECT
                    s.id,
                    s.student_id,
                    s.full_name,
                    s.is_validated,
                    c.id AS college_id,
                    c.college_name,
                    c.license_capacity
                 FROM students s
                 JOIN colleges c ON s.college_id = c.id
                 WHERE s.student_id = $1
                 AND c.college_name = $2
                 FOR UPDATE OF c`,
                [studentId.trim(), college.trim()]
            );

            if (studentResult.rows.length === 0) {
                await client.query("ROLLBACK");
                transactionStarted = false;

                return res.status(404).json({
                    message: "Student or college not found"
                });
            }

            const student = studentResult.rows[0];

            // Check student validation.
            if (student.is_validated !== true) {
                await client.query("ROLLBACK");
                transactionStarted = false;

                return res.status(403).json({
                    message: "Student account is not validated"
                });
            }

            // Check license capacity.
            const remainingLicenses =
                await licenseCapacityService.assertCapacityAvailable(
                    student.college_id
                );

            const usedLicenses =
                Number(student.license_capacity) - remainingLicenses;

            // Save the session in PostgreSQL.
            const sessionResult = await client.query(
                `INSERT INTO tool_sessions
                    (student_id, tool_name, status)
                 VALUES ($1, $2, 'PENDING')
                 RETURNING id, student_id, tool_name, status, requested_at`,
                [student.id, tool.trim()]
            );

            await client.query("COMMIT");
            transactionStarted = false;

            // Update Redis active-session count.
            let redisUpdated = false;

            try {
                const activeSessionsKey =
                    getActiveSessionsCacheKey(student.college_name);

                const incrementScript = `
                    if redis.call("EXISTS", KEYS[1]) == 0 then
                        redis.call("SET", KEYS[1], ARGV[1])
                    end

                    local count = redis.call("INCR", KEYS[1])
                    redis.call("EXPIRE", KEYS[1], ARGV[2])

                    return count
                `;

                await redisClient.eval(incrementScript, {
                    keys: [activeSessionsKey],
                    arguments: [
                        String(usedLicenses),
                        String(CACHE_TTL)
                    ]
                });

                redisUpdated = true;
            } catch (cacheError) {
                console.error(
                    "Redis active-session increment failed:",
                    cacheError.message
                );
            }

            // Invalidate capacity cache.
            try {
                await redisClient.del(
                    getCapacityCacheKey(student.college_name)
                );
            } catch (cacheError) {
                console.error(
                    "Capacity cache invalidation failed:",
                    cacheError.message
                );
            }

            // Publish Kafka event unless Kafka is skipped for testing.
            let kafkaEventPublished = false;

            if (process.env.SKIP_KAFKA !== "true") {
                try {
                    await publishSessionRequested({
                        studentId: student.student_id,
                        collegeId: student.college_id
                    });

                    kafkaEventPublished = true;
                } catch (kafkaError) {
                    console.error(
                        "Kafka event publishing failed:",
                        kafkaError.message
                    );
                }
            } else {
                console.log(
                    "Kafka publishing skipped for integration tests."
                );
            }

            return res.status(201).json({
                message: "Tool session request created successfully",
                studentId: student.student_id,
                studentName: student.full_name,
                college: student.college_name,
                session: sessionResult.rows[0],
                licenseCapacity: Number(student.license_capacity),
                usedLicenses: usedLicenses + 1,
                availableLicenses: remainingLicenses - 1,
                redisActiveSessionCountUpdated: redisUpdated,
                kafkaEventPublished
            });
        } catch (error) {
            if (client && transactionStarted) {
                try {
                    await client.query("ROLLBACK");
                } catch (rollbackError) {
                    console.error(
                        "Rollback error:",
                        rollbackError.message
                    );
                }
            }

            if (error instanceof LicenseCapacityExceededError) {
                return res.status(409).json({
                    message: "No available software licenses",
                    licenseCapacity: error.licenseCapacity
                });
            }

            if (error instanceof CollegeNotFoundError) {
                return res.status(404).json({
                    message: "College not found"
                });
            }

            console.error("Session request error:", error);

            return res.status(500).json({
                message: "Failed to create tool session request"
            });
        } finally {
            if (client) {
                client.release();
            }
        }
    });

    return app;
}

// Start API only when this file is executed directly.
const PORT = process.env.PORT || 3000;

async function startServer() {
    try {
        await pool.query("SELECT 1");
        console.log("Connected to PostgreSQL");

        await connectRedis();
        console.log("Redis connection established");

        // Skip Kafka startup only when explicitly requested.
        if (process.env.SKIP_KAFKA === "true") {
            console.log("Kafka connection skipped for integration tests.");
        } else {
            try {
                await connectProducer();
            } catch (kafkaError) {
                console.error(
                    "Kafka is not available during startup:",
                    kafkaError.message
                );
            }
        }

        const app = createApp();

        app.listen(PORT, "0.0.0.0", () => {
            console.log(`API running on port ${PORT}`);
        });
    } catch (error) {
        console.error("Failed to start API:", error.message);
        process.exit(1);
    }
}

if (require.main === module) {
    startServer();
}

module.exports = { createApp };
