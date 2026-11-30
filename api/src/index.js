const express = require("express");
const path = require("path");
const pool = require("./db");

const app = express();

app.use(express.json());

// Serve front-end files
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

// Request a tool session with student account validation
app.post("/sessions", async (req, res) => {
    const { studentId, college, tool } = req.body;

    if (!studentId || !college || !tool) {
        return res.status(400).json({
            message: "Please provide studentId, college, and tool"
        });
    }

    try {
        const result = await pool.query(
            `SELECT id, student_id, is_validated
             FROM students
             WHERE student_id = $1`,
            [studentId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Student not found"
            });
        }

        const student = result.rows[0];

        if (student.is_validated !== true) {
            return res.status(403).json({
                message: "Student account is not validated"
            });
        }

        return res.status(201).json({
            message: "Request submitted successfully",
            status: "PENDING",
            studentId,
            college,
            tool
        });

    } catch (error) {
        console.error("Session request error:", error);

        return res.status(500).json({
            message: "Internal server error while processing session request"
        });
    }
});

// Start server
const PORT = process.env.PORT || 3000;

app.listen(PORT, "0.0.0.0", () => {
    console.log(`API running on port ${PORT}`);
});
