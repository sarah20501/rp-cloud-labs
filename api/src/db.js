const { Pool } = require("pg");

const pool = new Pool({
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT || 5432),
    database: process.env.DB_NAME || "rp_cloud_labs",
    user: process.env.DB_USER || "rp_user",
    password: process.env.DB_PASSWORD || "rp_password"
});

pool.on("error", (error) => {
    console.error("Unexpected PostgreSQL connection error:", error);
});

module.exports = pool;
