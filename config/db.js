const path = require("path");
const sqlite3 = require("sqlite3").verbose();

const DB_PATH = path.join(__dirname, "..", "delivery.db");
const db = new sqlite3.Database(DB_PATH, (err) => {
    if (err) {
        console.error("Failed to open SQLite database:", err.message);
        process.exit(1);
    }
});

function ensureColumn(tableName, columnName, definition) {
    db.all(`PRAGMA table_info(${tableName})`, [], (err, columns) => {
        if (err) {
            console.error(`Failed to inspect ${tableName}:`, err.message);
            return;
        }

        const exists = columns.some((column) => column.name === columnName);
        if (!exists) {
            db.run(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${definition}`, (alterErr) => {
                if (alterErr) {
                    console.error(`Failed to add ${columnName} to ${tableName}:`, alterErr.message);
                }
            });
        }
    });
}

db.serialize(() => {
    db.run("PRAGMA journal_mode = WAL;");
    db.run("PRAGMA synchronous = NORMAL;");
    db.run("PRAGMA foreign_keys = ON;");

    db.run(`
        CREATE TABLE IF NOT EXISTS admins (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE,
            passwordHash TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT 'admin',
            sessionToken TEXT,
            createdAt TEXT NOT NULL,
            updatedAt TEXT NOT NULL
        )
    `);

    db.run(`
        CREATE TABLE IF NOT EXISTS foods (
            id INTEGER PRIMARY KEY,
            name TEXT NOT NULL,
            price REAL NOT NULL,
            image TEXT,
            restaurant TEXT,
            category TEXT NOT NULL,
            createdAt TEXT NOT NULL,
            updatedAt TEXT NOT NULL
        )
    `);

    db.run(`
        CREATE TABLE IF NOT EXISTS orders (
            id TEXT PRIMARY KEY,
            orderReference TEXT UNIQUE,
            customerName TEXT,
            customerEmail TEXT,
            customerPhone TEXT,
            customerAddress TEXT,
            items TEXT,
            total REAL,
            totalItems INTEGER,
            status TEXT NOT NULL DEFAULT 'pending',
            createdAt TEXT,
            updatedAt TEXT
        )
    `);

    db.run(`
        CREATE TABLE IF NOT EXISTS replies (
            id TEXT PRIMARY KEY,
            from_email TEXT,
            subject TEXT,
            text TEXT,
            html TEXT,
            orderReference TEXT,
            receivedAt TEXT,
            matchedOrder TEXT
        )
    `);

    db.run(`
        CREATE TABLE IF NOT EXISTS auto_reply_settings (
            id TEXT PRIMARY KEY,
            subject TEXT,
            message TEXT,
            fromName TEXT,
            fromEmail TEXT,
            replyTo TEXT,
            cc TEXT,
            bcc TEXT,
            isEnabled INTEGER DEFAULT 1,
            createdAt TEXT,
            updatedAt TEXT
        )
    `);

    ensureColumn("orders", "status", "TEXT NOT NULL DEFAULT 'pending'");
    ensureColumn("orders", "updatedAt", "TEXT");
});

function closeDatabase() {
    db.close((err) => {
        if (err) {
            console.error("Error closing database:", err.message);
        }
    });
}

process.on("SIGINT", closeDatabase);
process.on("SIGTERM", closeDatabase);

module.exports = db;
