// SQLite database connection from config/db.js
const db = require("../../config/db");

function parseOrder(order) {
    if (!order) return null;

    return {
        ...order,
        items: JSON.parse(order.items || "[]"),
        total: Number(order.total || 0),
        totalItems: Number(order.totalItems || 0)
    };
}

exports.createOrder = async (req, res) => {
    const payload = req.body || {};
    const orderReference = String(payload.orderReference || `QE-${Date.now()}`).trim();
    const items = Array.isArray(payload.items) ? payload.items : [];

    if (!items.length) {
        res.status(400).json({ error: "At least one order item is required." });
        return;
    }

    const total = Number(payload.total);
    const totalItems = Number(payload.totalItems);
    const now = new Date().toISOString();
    const order = {
        id: `order-${Date.now()}`,
        orderReference,
        customerName: String(payload.customerName || "").trim(),
        customerEmail: String(payload.customerEmail || "").trim(),
        customerPhone: String(payload.customerPhone || "").trim(),
        customerAddress: String(payload.customerAddress || "").trim(),
        items: JSON.stringify(items),
        total: Number.isNaN(total) ? 0 : total,
        totalItems: Number.isNaN(totalItems) ? items.length : totalItems,
        status: "pending",
        createdAt: now,
        updatedAt: now
    };

    try {
        await db.run(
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
            ],
            function (err) {
                if (err) {
                    if (String(err.message || "").includes("UNIQUE")) {
                        return res.status(409).json({ error: "Order reference already exists." });
                    }
                    return res.status(500).json({ error: "Failed to create order." });
                }

                res.status(201).json({ success: true, order: parseOrder(order) });
            }
        );
    } catch (error) {
        res.status(500).json({ error: "Failed to create order." });
    }
};

exports.getOrderByReference = async (req, res) => {
    try {
        db.get("SELECT * FROM orders WHERE orderReference = ?", [req.params.orderReference], (err, row) => {
            if (err) return res.status(500).json({ error: err.message });
            if (!row) return res.status(404).json({ error: "Order not found." });
            res.json(parseOrder(row));
        });
    } catch (error) {
        res.status(500).json({ error: "Failed to fetch order." });
    }
};