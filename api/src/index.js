const express = require("express");
const path = require("path");
const pool = require("./config/database");

function createApp(dbPool = pool) {
    const app = express();

    app.use(express.json());

    app.use(express.static(path.join(__dirname, "../public")));

    app.get("/", (req, res) => {
        res.json({
            message: "Welcome to RP-Cloud Labs Tool-Session Service"
        });
    });

    app.get("/health", (req, res) => {
        res.status(200).json({
            status: "UP",
            service: "Tool-Session Service"
        });
    });

    app.post("/sessions", async (req, res) => {
        const { studentId, college, tool } = req.body;

        if (!studentId || !college || !tool) {
            return res.status(400).json({
                message: "Please provide studentId, college, and tool"
            });
        }

        try {
            const studentResult = await dbPool.query(
                `SELECT s.id, s.student_id, s.is_validated
                 FROM students s
                 INNER JOIN colleges c ON s.college_id = c.id
                 WHERE s.student_id = $1
                 AND c.college_name = $2`,
                [studentId, college]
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
                `INSERT INTO tool_sessions (student_id, tool_name)
                 VALUES ($1, $2)
                 RETURNING id, student_id, tool_name, status, requested_at`,
                [student.id, tool]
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
    });

    return app;
}

if (require.main === module) {
    const app = createApp();
    const PORT = process.env.PORT || 3000;

    app.listen(PORT, "0.0.0.0", () => {
        console.log(`API running on port ${PORT}`);
    });
}

module.exports = { createApp };
