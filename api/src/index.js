
const express = require("express");
const path = require("path");
const pool = require("./config/database");

const app = express();

app.use(express.json());

// Serve front-end files from the public folder
app.use(express.static(path.join(__dirname, "../public")));

// Home route
app.get("/", (req, res) => {
    res.json({
        message: "Welcome to RP-Cloud Labs Tool-Session Service"
    });
});

// Health check route
app.get("/health", (req, res) => {
    res.status(200).json({
        status: "UP",
        service: "Tool-Session Service"
    });
});

// Request a tool session and save it in PostgreSQL
app.post("/sessions", async (req, res) => {
    const { studentId, college, tool } = req.body;

    if (!studentId || !college || !tool) {
        return res.status(400).json({
            message: "Please provide studentId, college, and tool"
        });
    }

    try {
        // Find the student and verify the college
        const studentResult = await pool.query(
            `SELECT s.id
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

        const databaseStudentId = studentResult.rows[0].id;

        // Insert the session request into PostgreSQL
        const sessionResult = await pool.query(
            `INSERT INTO tool_sessions (student_id, tool_name)
             VALUES ($1, $2)
             RETURNING id, student_id, tool_name, status, requested_at`,
            [databaseStudentId, tool]
        );

        return res.status(201).json({
            message: "Request submitted successfully",
            session: sessionResult.rows[0]
        });

    } catch (error) {
        console.error("Database error:", error);

        return res.status(500).json({
            message: "Failed to submit session request"
        });
    }
});

// Start server
const PORT = process.env.PORT || 3000;

app.listen(PORT, "0.0.0.0", () => {
    console.log(`API running on port ${PORT}`);
});
