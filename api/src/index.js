
const express = require("express");
const path = require("path");

const pool = require("./config/database");
const { redisClient, connectRedis } = require("./config/redis");

const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, "../public")));

const CACHE_TTL = 30;

// Generate a Redis key for college license capacity
function getCapacityCacheKey(college) {
    return `license-capacity:${encodeURIComponent(
        college.trim().toLowerCase()
    )}`;
}

// Generate a Redis key for college active sessions
function getActiveSessionsCacheKey(college) {
    return `active-sessions:${encodeURIComponent(
        college.trim().toLowerCase()
    )}`;
}

// Home route
app.get("/", (req, res) => {
    res.json({
        message: "Welcome to RP-Cloud Labs Tool-Session Service"
    });
});

// Health check route
app.get("/health", async (req, res) => {
    try {
        await pool.query("SELECT 1");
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

// Get college license capacity using Redis caching
app.get("/colleges/:collegeName/capacity", async (req, res) => {
    const collegeName = req.params.collegeName.trim();
    const cacheKey = getCapacityCacheKey(collegeName);

    try {
        // Check Redis first
        try {
            const cachedData = await redisClient.get(cacheKey);

            if (cachedData) {
                return res.status(200).json({
                    ...JSON.parse(cachedData),
                    cached: true
                });
            }
        } catch (cacheError) {
            console.error("Redis cache read failed:", cacheError.message);
        }

        // Retrieve fresh data from PostgreSQL
        const result = await pool.query(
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
            licenseCapacity: college.license_capacity,
            usedLicenses: Number(college.used_licenses),
            availableLicenses:
                college.license_capacity -
                Number(college.used_licenses)
        };

        // Cache the result for 30 seconds
        try {
            await redisClient.setEx(
                cacheKey,
                CACHE_TTL,
                JSON.stringify(responseData)
            );
        } catch (cacheError) {
            console.error("Redis cache write failed:", cacheError.message);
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

// Get the current active-session count for a college
app.get("/colleges/:collegeName/active-sessions", async (req, res) => {
    const collegeName = req.params.collegeName.trim();
    const cacheKey = getActiveSessionsCacheKey(collegeName);

    try {
        // First, check Redis for the active-session count
        const cachedCount = await redisClient.get(cacheKey);

        if (cachedCount !== null) {
            return res.status(200).json({
                college: collegeName,
                activeSessions: Number(cachedCount),
                cached: true
            });
        }

        // If not cached, retrieve the count from PostgreSQL
        const result = await pool.query(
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

        // Store the active-session count in Redis for 30 seconds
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
        console.error("Active-session count error:", error.message);

        return res.status(500).json({
            message: "Failed to retrieve active-session count"
        });
    }
});

// Create a tool session request
app.post("/sessions", async (req, res) => {
    const { studentId, college, tool } = req.body;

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

    let client;
    let transactionStarted = false;

    try {
        client = await pool.connect();

        await client.query("BEGIN");
        transactionStarted = true;

        // Find student and lock the college row
        const studentResult = await client.query(
            `SELECT
                s.id,
                s.student_id,
                s.full_name,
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

        // Count PENDING and APPROVED sessions
        const capacityResult = await client.query(
            `SELECT COUNT(*) AS used_licenses
             FROM tool_sessions ts
             JOIN students s ON ts.student_id = s.id
             WHERE s.college_id = $1
             AND ts.status IN ('PENDING', 'APPROVED')`,
            [student.college_id]
        );

        const usedLicenses = Number(
            capacityResult.rows[0].used_licenses
        );

        // Check available license capacity
        if (usedLicenses >= student.license_capacity) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(409).json({
                message: "No available software licenses",
                licenseCapacity: student.license_capacity,
                usedLicenses
            });
        }

        // Save the session request in PostgreSQL
        const sessionResult = await client.query(
            `INSERT INTO tool_sessions
                (student_id, tool_name, status)
             VALUES ($1, $2, 'PENDING')
             RETURNING id, tool_name, status, requested_at`,
            [student.id, tool.trim()]
        );

        // Commit the transaction
        await client.query("COMMIT");
        transactionStarted = false;

        // Update Redis only after successful session creation
        let redisUpdated = false;

        try {
            const activeSessionsKey =
                getActiveSessionsCacheKey(student.college_name);

            // Initialize the key with the previous database count
            // if it does not exist, then increment atomically.
            const incrementScript = `
                if redis.call("EXISTS", KEYS[1]) == 0 then
                    redis.call("SET", KEYS[1], ARGV[1])
                end

                local count = redis.call("INCR", KEYS[1])
                redis.call("EXPIRE", KEYS[1], ARGV[2])

                return count
            `;

            const newActiveCount = await redisClient.eval(
                incrementScript,
                {
                    keys: [activeSessionsKey],
                    arguments: [
                        String(usedLicenses),
                        String(CACHE_TTL)
                    ]
                }
            );

            redisUpdated = true;

            console.log(
                `Redis active sessions for ${student.college_name}: ${newActiveCount}`
            );

        } catch (cacheError) {
            console.error(
                "Redis active-session increment failed:",
                cacheError.message
            );
        }

        // Invalidate the capacity cache so it can be refreshed
        try {
            await redisClient.del(
                getCapacityCacheKey(student.college_name)
            );
        } catch (cacheError) {
            console.error(
                "Redis capacity cache invalidation failed:",
                cacheError.message
            );
        }

        return res.status(201).json({
            message: "Tool session request created successfully",
            studentId: student.student_id,
            studentName: student.full_name,
            college: student.college_name,
            session: sessionResult.rows[0],
            licenseCapacity: student.license_capacity,
            usedLicenses: usedLicenses + 1,
            availableLicenses:
                student.license_capacity - usedLicenses - 1,
            redisActiveSessionCountUpdated: redisUpdated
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

// Start server after connecting to PostgreSQL and Redis
const PORT = process.env.PORT || 3000;

async function startServer() {
    try {
        await pool.query("SELECT 1");
        console.log("Connected to PostgreSQL");

        await connectRedis();
        console.log("Redis connection established");

        app.listen(PORT, "0.0.0.0", () => {
            console.log(`API running on port ${PORT}`);
        });

    } catch (error) {
        console.error("Failed to start API:", error.message);
        process.exit(1);
    }
}

startServer();
