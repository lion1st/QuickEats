const crypto = require("crypto");
const express = require("express");
const https = require("https");
const path = require("path");
const cors = require("cors");
const db = require("./config/db");
const defaultFoods = require("./data");

require("dotenv").config({ path: path.join(__dirname, "email.env") });

const PORT = Number(process.env.PORT) || 3001;
const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET || "";
const EMAILJS_PUBLIC_KEY = process.env.EMAILJS_PUBLIC_KEY || "HizbmT_9Fr6D8qZGN";
const EMAILJS_SERVICE_ID = process.env.EMAILJS_SERVICE_ID || "service_g9h70af";
const EMAILJS_TEMPLATE_ID = process.env.EMAILJS_TEMPLATE_ID || "template_y7inork";
const ORDER_NOTIFICATION_EMAIL =
    process.env.ORDER_NOTIFICATION_EMAIL || "cyubahiroallain1@gmail.com";
const DEFAULT_ADMIN_EMAIL = "admin@quickeats.com";
const DEFAULT_ADMIN_PASSWORD = "1234";

const ORDER_STATUS_CONFIG = {
    pending: { label: "Preparing your order...", progress: 20 },
    confirmed: { label: "Order confirmed.", progress: 40 },
    preparing: { label: "The kitchen is preparing your meal.", progress: 60 },
    on_the_way: { label: "Driver is on the way.", progress: 85 },
    delivered: { label: "Delivered successfully.", progress: 100 }
};

const app = express();

function dbRun(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.run(sql, params, function onRun(err) {
            if (err) {
                reject(err);
                return;
            }

            resolve({
                lastID: this.lastID,
                changes: this.changes
            });
        });
    });
}

function dbGet(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.get(sql, params, (err, row) => {
            if (err) {
                reject(err);
                return;
            }

            resolve(row || null);
        });
    });
}

function dbAll(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.all(sql, params, (err, rows) => {
            if (err) {
                reject(err);
                return;
            }

            resolve(rows || []);
        });
    });
}

function createPasswordHash(password) {
    const salt = crypto.randomBytes(16).toString("hex");
    const hash = crypto.scryptSync(password, salt, 64).toString("hex");
    return `${salt}:${hash}`;
}

function verifyPassword(password, storedHash) {
    if (!storedHash || !storedHash.includes(":")) {
        return false;
    }

    const [salt, expected] = storedHash.split(":");
    const actual = crypto.scryptSync(password, salt, 64).toString("hex");

    return crypto.timingSafeEqual(Buffer.from(actual, "hex"), Buffer.from(expected, "hex"));
}

function createSessionToken() {
    return crypto.randomBytes(24).toString("hex");
}

function normalizeFood(food) {
    return {
        id: Number(food.id),
        name: String(food.name || "").trim(),
        price: Number(food.price),
        image: String(food.image || "").trim(),
        restaurant: String(food.restaurant || "").trim(),
        category: String(food.category || "").trim()
    };
}

function parseOrder(order) {
    if (!order) {
        return null;
    }

    const statusKey = ORDER_STATUS_CONFIG[order.status] ? order.status : "pending";

    return {
        ...order,
        total: Number(order.total) || 0,
        totalItems: Number(order.totalItems) || 0,
        items: safeParseJson(order.items, []),
        tracking: {
            status: statusKey,
            label: ORDER_STATUS_CONFIG[statusKey].label,
            progress: ORDER_STATUS_CONFIG[statusKey].progress
        }
    };
}

function safeParseJson(value, fallback) {
    try {
        return JSON.parse(value);
    } catch (error) {
        return fallback;
    }
}

function sendEmailViaEmailJS(templateParams) {
    return new Promise((resolve, reject) => {
        const data = JSON.stringify({
            service_id: EMAILJS_SERVICE_ID,
            template_id: EMAILJS_TEMPLATE_ID,
            user_id: EMAILJS_PUBLIC_KEY,
            template_params: templateParams
        });

        const request = https.request(
            {
                hostname: "api.emailjs.com",
                port: 443,
                path: "/api/v1.0/email/send",
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Content-Length": Buffer.byteLength(data)
                }
            },
            (response) => {
                let raw = "";
                response.on("data", (chunk) => {
                    raw += chunk;
                });
                response.on("end", () => {
                    if (response.statusCode >= 200 && response.statusCode < 300) {
                        resolve({ success: true, raw });
                        return;
                    }

                    reject(new Error(`EmailJS API error ${response.statusCode}: ${raw}`));
                });
            }
        );

        request.on("error", reject);
        request.write(data);
        request.end();
    });
}

function escapeHtml(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function buildOrderNotificationEmail(order) {
    const items = safeParseJson(order.items, []);
    const itemsSummary = items
        .map((item, index) => {
            const quantity = Number(item.quantity) || 1;
            const itemTotal = (Number(item.price) || 0) * quantity;
            return `${index + 1}. ${item.name} x${quantity} - RWF ${itemTotal}`;
        })
        .join("\n");

    const itemsHtml = items
        .map((item, index) => {
            const quantity = Number(item.quantity) || 1;
            const itemTotal = (Number(item.price) || 0) * quantity;

            return `
                <tr>
                    <td style="padding: 12px 0; border-bottom: 1px solid #f0e4db;">${index + 1}. ${escapeHtml(item.name || "Item")}</td>
                    <td style="padding: 12px 0; border-bottom: 1px solid #f0e4db; color: #7a5c4d;">${escapeHtml(item.restaurant || "QuickEats")}</td>
                    <td style="padding: 12px 0; border-bottom: 1px solid #f0e4db; text-align: center;">${escapeHtml(quantity)}</td>
                    <td style="padding: 12px 0; border-bottom: 1px solid #f0e4db; text-align: right; font-weight: 700;">RWF ${escapeHtml(itemTotal)}</td>
                </tr>
            `;
        })
        .join("");

    return {
        to_email: ORDER_NOTIFICATION_EMAIL,
        subject: `New QuickEats Order ${order.orderReference}`,
        client_name: order.customerName || "Not provided",
        client_phone: order.customerPhone || "Not provided",
        client_address: order.customerAddress || "Not provided",
        order_items: itemsSummary,
        total_items: order.totalItems,
        total_amount: `RWF ${order.total}`,
        message: [
            `Order Reference: ${order.orderReference}`,
            `Client Name: ${order.customerName || "Not provided"}`,
            `Phone Number: ${order.customerPhone || "Not provided"}`,
            `Delivery Area: ${order.customerAddress || "Not provided"}`,
            "",
            "Items:",
            itemsSummary,
            "",
            `Total Items: ${order.totalItems}`,
            `Total: RWF ${order.total}`
        ].join("\n"),
        message_html: `
            <div style="margin: 0; padding: 24px; background: #fff7f1; font-family: Arial, sans-serif; color: #222;">
                <div style="max-width: 640px; margin: 0 auto; background: #ffffff; border-radius: 18px; overflow: hidden; border: 1px solid #f3dfd3;">
                    <div style="padding: 24px 28px; background: linear-gradient(135deg, #ff6b35, #ff9f1c); color: #ffffff;">
                        <p style="margin: 0 0 8px; font-size: 12px; letter-spacing: 0.16em; text-transform: uppercase;">QuickEats</p>
                        <h2 style="margin: 0; font-size: 28px;">New Order ${escapeHtml(order.orderReference)}</h2>
                    </div>
                    <div style="padding: 28px;">
                        <p style="margin: 0 0 18px; font-size: 16px; line-height: 1.6;">A client has placed a new order. Here are the delivery details and ordered items.</p>
                        <div style="padding: 18px; border-radius: 14px; background: #fff7f1; border: 1px solid #f4e0d4; margin-bottom: 22px;">
                            <p style="margin: 0 0 10px;"><strong>Client Name:</strong> ${escapeHtml(order.customerName || "Not provided")}</p>
                            <p style="margin: 0 0 10px;"><strong>Phone Number:</strong> ${escapeHtml(order.customerPhone || "Not provided")}</p>
                            <p style="margin: 0;"><strong>Delivery Area:</strong> ${escapeHtml(order.customerAddress || "Not provided")}</p>
                        </div>
                        <table style="width: 100%; border-collapse: collapse; margin-bottom: 22px;">
                            <thead>
                                <tr>
                                    <th style="padding-bottom: 10px; text-align: left; border-bottom: 2px solid #f0e4db;">Item</th>
                                    <th style="padding-bottom: 10px; text-align: left; border-bottom: 2px solid #f0e4db;">Restaurant</th>
                                    <th style="padding-bottom: 10px; text-align: center; border-bottom: 2px solid #f0e4db;">Qty</th>
                                    <th style="padding-bottom: 10px; text-align: right; border-bottom: 2px solid #f0e4db;">Price</th>
                                </tr>
                            </thead>
                            <tbody>${itemsHtml}</tbody>
                        </table>
                        <p style="margin: 0 0 14px; color: #5f5f5f; font-weight: 700;">Total Items: ${escapeHtml(order.totalItems)}</p>
                        <div style="display: inline-block; padding: 14px 18px; border-radius: 14px; background: #222; color: #fff; font-size: 18px; font-weight: 700;">
                            Total: RWF ${escapeHtml(order.total)}
                        </div>
                    </div>
                </div>
            </div>
        `
    };
}

async function sendOrderNotificationEmail(order) {
    const templateParams = buildOrderNotificationEmail(order);
    return sendEmailViaEmailJS(templateParams);
}

function sanitizeAdmin(admin) {
    return {
        id: admin.id,
        name: admin.name,
        email: admin.email,
        role: admin.role
    };
}

async function authenticateAdmin(req, res, next) {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";

    if (!token) {
        res.status(401).json({ error: "Admin session required." });
        return;
    }

    try {
        const admin = await dbGet("SELECT * FROM admins WHERE sessionToken = ?", [token]);
        if (!admin) {
            res.status(401).json({ error: "Invalid admin session." });
            return;
        }

        req.admin = admin;
        req.sessionToken = token;
        next();
    } catch (error) {
        res.status(500).json({ error: "Failed to authenticate admin." });
    }
}

function normaliseReplyPayload(payload) {
    const bodyText = payload.text || payload.body || payload.plain || payload.message || "";
    const subject = payload.subject || "";
    const orderReferenceMatch =
        payload.orderReference ||
        subject.match(/QE-\d+/i)?.[0] ||
        bodyText.match(/QE-\d+/i)?.[0] ||
        "";

    return {
        id: `reply-${Date.now()}`,
        from: payload.from || payload.sender || payload.from_email || "Unknown sender",
        subject: subject || "Reply received",
        text: bodyText,
        html: payload.html || "",
        orderReference: orderReferenceMatch,
        receivedAt: new Date().toISOString()
    };
}

async function attachReplyToOrder(reply) {
    if (!reply.orderReference) {
        return null;
    }

    return dbGet(
        "SELECT orderReference, customerName, total, status FROM orders WHERE orderReference = ?",
        [reply.orderReference]
    );
}

async function seedDefaults() {
    const existingAdmin = await dbGet("SELECT id FROM admins WHERE email = ?", [DEFAULT_ADMIN_EMAIL]);
    if (!existingAdmin) {
        const now = new Date().toISOString();
        await dbRun(
            `INSERT INTO admins (id, name, email, passwordHash, role, createdAt, updatedAt)
             VALUES (?, ?, ?, ?, 'admin', ?, ?)`,
            [
                `admin-${Date.now()}`,
                "Main Admin",
                DEFAULT_ADMIN_EMAIL,
                createPasswordHash(DEFAULT_ADMIN_PASSWORD),
                now,
                now
            ]
        );
    }

    for (const item of defaultFoods) {
        const food = normalizeFood(item);
        const existingFood = await dbGet("SELECT id FROM foods WHERE id = ?", [food.id]);

        if (!existingFood) {
            const now = new Date().toISOString();
            await dbRun(
                `INSERT INTO foods (id, name, price, image, restaurant, category, createdAt, updatedAt)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    food.id,
                    food.name,
                    food.price,
                    food.image,
                    food.restaurant,
                    food.category,
                    now,
                    now
                ]
            );
        }
    }
}

app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(express.static(__dirname));

app.get("/api/health", async (req, res) => {
    try {
        const foodCount = await dbGet("SELECT COUNT(*) AS total FROM foods");
        res.json({
            ok: true,
            database: "sqlite",
            foods: foodCount?.total || 0
        });
    } catch (error) {
        res.status(500).json({ ok: false, error: "Health check failed." });
    }
});

app.get("/api/foods", async (req, res) => {
    try {
        const foods = await dbAll("SELECT * FROM foods ORDER BY id ASC");
        res.json(foods.map(normalizeFood));
    } catch (error) {
        res.status(500).json({ error: "Failed to load foods." });
    }
});

app.post("/api/admin/signup", async (req, res) => {
    const name = String(req.body.name || "").trim();
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "").trim();

    if (!name || !email || !password) {
        res.status(400).json({ error: "Name, email, and password are required." });
        return;
    }

    try {
        const existingAdmin = await dbGet("SELECT id FROM admins WHERE email = ?", [email]);
        if (existingAdmin) {
            res.status(409).json({ error: "An admin already exists with that email." });
            return;
        }

        const now = new Date().toISOString();
        const sessionToken = createSessionToken();
        const adminRecord = {
            id: `admin-${Date.now()}`,
            name,
            email,
            passwordHash: createPasswordHash(password),
            role: "admin",
            sessionToken,
            createdAt: now,
            updatedAt: now
        };

        await dbRun(
            `INSERT INTO admins (id, name, email, passwordHash, role, sessionToken, createdAt, updatedAt)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                adminRecord.id,
                adminRecord.name,
                adminRecord.email,
                adminRecord.passwordHash,
                adminRecord.role,
                adminRecord.sessionToken,
                adminRecord.createdAt,
                adminRecord.updatedAt
            ]
        );

        res.status(201).json({
            token: sessionToken,
            admin: sanitizeAdmin(adminRecord)
        });
    } catch (error) {
        res.status(500).json({ error: "Failed to create admin account." });
    }
});

app.post("/api/admin/login", async (req, res) => {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "").trim();

    if (!email || !password) {
        res.status(400).json({ error: "Email and password are required." });
        return;
    }

    try {
        const admin = await dbGet("SELECT * FROM admins WHERE email = ?", [email]);
        if (!admin || !verifyPassword(password, admin.passwordHash)) {
            res.status(401).json({ error: "Invalid email or password." });
            return;
        }

        const sessionToken = createSessionToken();
        await dbRun("UPDATE admins SET sessionToken = ?, updatedAt = ? WHERE id = ?", [
            sessionToken,
            new Date().toISOString(),
            admin.id
        ]);

        res.json({
            token: sessionToken,
            admin: sanitizeAdmin(admin)
        });
    } catch (error) {
        res.status(500).json({ error: "Failed to log in." });
    }
});

app.get("/api/admin/session", authenticateAdmin, async (req, res) => {
    res.json({
        token: req.sessionToken,
        admin: sanitizeAdmin(req.admin)
    });
});

app.post("/api/admin/logout", authenticateAdmin, async (req, res) => {
    try {
        await dbRun("UPDATE admins SET sessionToken = NULL, updatedAt = ? WHERE id = ?", [
            new Date().toISOString(),
            req.admin.id
        ]);
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: "Failed to log out." });
    }
});

app.get("/api/admin/orders", authenticateAdmin, async (req, res) => {
    try {
        const orders = await dbAll("SELECT * FROM orders ORDER BY createdAt DESC");
        res.json(orders.map(parseOrder));
    } catch (error) {
        res.status(500).json({ error: "Failed to load orders." });
    }
});

app.patch("/api/admin/orders/:orderReference/status", authenticateAdmin, async (req, res) => {
    const orderReference = req.params.orderReference;
    const status = String(req.body.status || "").trim();

    if (!ORDER_STATUS_CONFIG[status]) {
        res.status(400).json({ error: "Invalid order status." });
        return;
    }

    try {
        const result = await dbRun(
            "UPDATE orders SET status = ?, updatedAt = ? WHERE orderReference = ?",
            [status, new Date().toISOString(), orderReference]
        );

        if (!result.changes) {
            res.status(404).json({ error: "Order not found." });
            return;
        }

        const order = await dbGet("SELECT * FROM orders WHERE orderReference = ?", [orderReference]);
        res.json({ success: true, order: parseOrder(order) });
    } catch (error) {
        res.status(500).json({ error: "Failed to update order status." });
    }
});

app.get("/api/admin/foods", authenticateAdmin, async (req, res) => {
    try {
        const foods = await dbAll("SELECT * FROM foods ORDER BY id ASC");
        res.json(foods.map(normalizeFood));
    } catch (error) {
        res.status(500).json({ error: "Failed to load foods." });
    }
});

app.post("/api/admin/foods", authenticateAdmin, async (req, res) => {
    const now = new Date().toISOString();
    const food = normalizeFood({
        id: Date.now(),
        ...req.body
    });

    if (!food.name || !food.category || Number.isNaN(food.price)) {
        res.status(400).json({ error: "Name, price, and category are required." });
        return;
    }

    try {
        await dbRun(
            `INSERT INTO foods (id, name, price, image, restaurant, category, createdAt, updatedAt)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [food.id, food.name, food.price, food.image, food.restaurant, food.category, now, now]
        );
        res.status(201).json({ success: true, food });
    } catch (error) {
        res.status(500).json({ error: "Failed to create food item." });
    }
});

app.put("/api/admin/foods/:id", authenticateAdmin, async (req, res) => {
    const food = normalizeFood({
        id: req.params.id,
        ...req.body
    });

    if (!food.name || !food.category || Number.isNaN(food.price)) {
        res.status(400).json({ error: "Name, price, and category are required." });
        return;
    }

    try {
        const result = await dbRun(
            `UPDATE foods
             SET name = ?, price = ?, image = ?, restaurant = ?, category = ?, updatedAt = ?
             WHERE id = ?`,
            [
                food.name,
                food.price,
                food.image,
                food.restaurant,
                food.category,
                new Date().toISOString(),
                food.id
            ]
        );

        if (!result.changes) {
            res.status(404).json({ error: "Food item not found." });
            return;
        }

        res.json({ success: true, food });
    } catch (error) {
        res.status(500).json({ error: "Failed to update food item." });
    }
});

app.delete("/api/admin/foods/:id", authenticateAdmin, async (req, res) => {
    try {
        const result = await dbRun("DELETE FROM foods WHERE id = ?", [req.params.id]);
        if (!result.changes) {
            res.status(404).json({ error: "Food item not found." });
            return;
        }

        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: "Failed to delete food item." });
    }
});

app.post("/api/orders", async (req, res) => {
    const payload = req.body || {};
    const orderReference = String(payload.orderReference || `QE-${Date.now()}`).trim();
    const items = Array.isArray(payload.items) ? payload.items : [];
    const customerName = String(payload.customerName || "").trim();
    const customerEmail = String(payload.customerEmail || "").trim();
    const customerPhone = String(payload.customerPhone || "").trim();
    const customerAddress = String(payload.customerAddress || "").trim();

    if (!items.length) {
        res.status(400).json({ error: "At least one order item is required." });
        return;
    }

    if (!customerName || !customerEmail || !customerPhone || !customerAddress) {
        res.status(400).json({ error: "Customer name, email, phone, and delivery area are required." });
        return;
    }

    const total = Number(payload.total);
    const totalItems = Number(payload.totalItems);
    const now = new Date().toISOString();
    const order = {
        id: `order-${Date.now()}`,
        orderReference,
        customerName,
        customerEmail,
        customerPhone,
        customerAddress,
        items: JSON.stringify(items),
        total: Number.isNaN(total) ? 0 : total,
        totalItems: Number.isNaN(totalItems) ? items.length : totalItems,
        status: "pending",
        createdAt: now,
        updatedAt: now
    };

    try {
        await dbRun(
            `INSERT INTO orders
             (id, orderReference, customerName, customerEmail, customerPhone, customerAddress, items, total, totalItems, status, createdAt, updatedAt)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                order.id,
                order.orderReference,
                order.customerName,
                order.customerEmail,
                order.customerPhone,
                order.customerAddress,
                order.items,
                order.total,
                order.totalItems,
                order.status,
                order.createdAt,
                order.updatedAt
            ]
        );

        let emailSent = false;
        let emailError = null;

        try {
            await sendOrderNotificationEmail(order);
            emailSent = true;
        } catch (error) {
            emailError = "Order saved, but notification email failed.";
            console.error("Order notification email failed:", error.message);
        }

        res.status(201).json({
            success: true,
            emailSent,
            emailError,
            order: parseOrder(order)
        });
    } catch (error) {
        if (String(error.message || "").includes("UNIQUE")) {
            res.status(409).json({ error: "Order reference already exists." });
            return;
        }

        res.status(500).json({ error: "Failed to create order." });
    }
});

app.get("/api/orders/:orderReference", async (req, res) => {
    try {
        const order = await dbGet("SELECT * FROM orders WHERE orderReference = ?", [req.params.orderReference]);
        if (!order) {
            res.status(404).json({ error: "Order not found." });
            return;
        }

        res.json(parseOrder(order));
    } catch (error) {
        res.status(500).json({ error: "Failed to load order." });
    }
});

app.get("/api/replies", authenticateAdmin, async (req, res) => {
    try {
        const replies = await dbAll("SELECT * FROM replies ORDER BY receivedAt DESC");
        res.json(replies);
    } catch (error) {
        res.status(500).json({ error: "Failed to load replies." });
    }
});

app.post("/api/email/replies/webhook", async (req, res) => {
    if (WEBHOOK_SECRET && req.headers["x-webhook-secret"] !== WEBHOOK_SECRET) {
        res.status(403).json({ error: "Invalid webhook secret." });
        return;
    }

    try {
        const reply = normaliseReplyPayload(req.body || {});
        const matchedOrder = await attachReplyToOrder(reply);

        await dbRun(
            `INSERT INTO replies (id, from_email, subject, text, html, orderReference, receivedAt, matchedOrder)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                reply.id,
                reply.from,
                reply.subject,
                reply.text,
                reply.html,
                reply.orderReference,
                reply.receivedAt,
                matchedOrder ? JSON.stringify(matchedOrder) : null
            ]
        );

        res.status(201).json({ success: true });
    } catch (error) {
        res.status(400).json({ error: "Invalid reply payload." });
    }
});

app.post("/api/send-reply", authenticateAdmin, async (req, res) => {
    const orderReference = String(req.body.orderReference || "").trim();
    const message = String(req.body.message || "").trim();

    if (!orderReference || !message) {
        res.status(400).json({ error: "orderReference and message are required." });
        return;
    }

    try {
        const order = await dbGet(
            "SELECT customerEmail, customerName FROM orders WHERE orderReference = ?",
            [orderReference]
        );

        if (!order) {
            res.status(404).json({ error: "Order not found." });
            return;
        }

        await sendEmailViaEmailJS({
            to_email: order.customerEmail,
            to_name: order.customerName,
            subject: `Reply to your order ${orderReference}`,
            message
        });

        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: "Failed to send email reply." });
    }
});

app.get("/api/auto-reply/settings", authenticateAdmin, async (req, res) => {
    try {
        const settings = await dbGet(
            "SELECT * FROM auto_reply_settings WHERE isEnabled = 1 ORDER BY updatedAt DESC LIMIT 1"
        );
        res.json(settings || {});
    } catch (error) {
        res.status(500).json({ error: "Failed to load auto-reply settings." });
    }
});

app.post("/api/auto-reply/settings", authenticateAdmin, async (req, res) => {
    const subject = String(req.body.subject || "").trim();
    const message = String(req.body.message || "").trim();

    if (!subject || !message) {
        res.status(400).json({ error: "subject and message are required." });
        return;
    }

    const now = new Date().toISOString();
    const settingsId = "auto-reply-1";

    try {
        await dbRun(
            `INSERT OR REPLACE INTO auto_reply_settings
             (id, subject, message, fromName, fromEmail, replyTo, cc, bcc, isEnabled, createdAt, updatedAt)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, COALESCE((SELECT createdAt FROM auto_reply_settings WHERE id = ?), ?), ?)`,
            [
                settingsId,
                subject,
                message,
                String(req.body.fromName || "").trim(),
                String(req.body.fromEmail || "").trim(),
                String(req.body.replyTo || "").trim(),
                String(req.body.cc || "").trim(),
                String(req.body.bcc || "").trim(),
                settingsId,
                now,
                now
            ]
        );

        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: "Failed to save auto-reply settings." });
    }
});

app.post("/api/auto-reply/send", authenticateAdmin, async (req, res) => {
    const toEmail = String(req.body.to_email || "").trim();
    const toName = String(req.body.to_name || "Customer").trim();
    const subjectOverride = String(req.body.subject_override || "").trim();

    if (!toEmail) {
        res.status(400).json({ error: "to_email is required." });
        return;
    }

    try {
        const settings = await dbGet(
            "SELECT * FROM auto_reply_settings WHERE isEnabled = 1 ORDER BY updatedAt DESC LIMIT 1"
        );

        if (!settings) {
            res.status(404).json({ error: "Auto-reply settings are not configured." });
            return;
        }

        await sendEmailViaEmailJS({
            to_email: toEmail,
            to_name: toName,
            subject: subjectOverride || settings.subject,
            message: settings.message,
            from_name: settings.fromName,
            from_email: settings.fromEmail
        });

        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: "Failed to send auto-reply." });
    }
});

app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "index.html"));
});

app.use((req, res) => {
    res.status(404).json({ error: "Not found." });
});

async function start() {
    await seedDefaults();

    const server = app.listen(PORT, () => {
        console.log(`Server running on http://localhost:${PORT}`);
        console.log(`Default admin login: ${DEFAULT_ADMIN_EMAIL} / ${DEFAULT_ADMIN_PASSWORD}`);
    });

    server.on("error", (error) => {
        if (error.code === "EADDRINUSE") {
            console.error(`Port ${PORT} is already in use.`);
            process.exit(1);
            return;
        }

        console.error(error);
    });
}

start().catch((error) => {
    console.error("Failed to start server:", error);
    process.exit(1);
});
