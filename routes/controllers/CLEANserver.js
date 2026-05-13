// Clean Express server setup
// Related files: routes/orderRoutes.js, config/db.js
const express = require("express");
const app = express();

app.use(express.json());

// routes
const orderRoutes = require("../orderRoutes");
app.use("/api/orders", orderRoutes);

const PORT = process.env.PORT || 3001;

const server = app.listen(PORT, () => {
    console.log(`🚀 Quick Eats running on http://localhost:${PORT}`);
});

server.on("error", (err) => {
    if (err.code === "EADDRINUSE") {
        console.log("❌ Port already in use. Close other servers.");
        process.exit(1);
    } else {
        console.error(err);
    }
});