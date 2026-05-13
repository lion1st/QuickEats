let foods = [];
let orders = [];
let editId = null;

const ORDER_STATUSES = [
    { value: "pending", label: "Pending" },
    { value: "confirmed", label: "Confirmed" },
    { value: "preparing", label: "Preparing" },
    { value: "on_the_way", label: "On The Way" },
    { value: "delivered", label: "Delivered" }
];

const nameInput = document.getElementById("name");
const priceInput = document.getElementById("price");
const imageInput = document.getElementById("image");
const restaurantInput = document.getElementById("restaurant");
const categoryInput = document.getElementById("category");
const updateBtn = document.getElementById("updateBtn");
const addBtn = document.getElementById("addBtn");
const adminBadge = document.getElementById("adminLiveBadge");
const adminBadgeText = document.getElementById("adminLiveBadgeText");
const adminListHeader = document.querySelector(".admin-list-header");

function formatCategory(category) {
    const value = String(category || "").trim().toLowerCase();
    return value ? value.charAt(0).toUpperCase() + value.slice(1) : "";
}

function setAdminBadgeStatus(status, label) {
    if (!adminBadge || !adminBadgeText) {
        return;
    }

    adminBadge.dataset.status = status;
    adminBadgeText.textContent = label;
}

function clearForm() {
    nameInput.value = "";
    priceInput.value = "";
    imageInput.value = "";
    restaurantInput.value = "";
    categoryInput.value = "";
}

function displayFoods() {
    const container = document.getElementById("adminList");
    container.innerHTML = "";

    if (!foods.length) {
        container.innerHTML = "<p>No foods added yet.</p>";
        return;
    }

    foods.forEach((food) => {
        container.innerHTML += `
            <div class="admin-card">
                ${food.image ? `<img src="${food.image}" alt="${food.name}" width="120">` : ""}
                <h3>${food.name}</h3>
                <p>RWF ${food.price}</p>
                <p>${food.category}</p>
                <p>${food.restaurant || "QuickEats"}</p>
                <button onclick="editFood(${food.id})">Edit</button>
                <button onclick="deleteFood(${food.id})">Delete</button>
            </div>
        `;
    });
}

function renderOrderActions(order) {
    const options = ORDER_STATUSES.map((status) => {
        const selected = status.value === order.status ? "selected" : "";
        return `<option value="${status.value}" ${selected}>${status.label}</option>`;
    }).join("");

    return `
        <div class="admin-form-actions">
            <select id="status-${order.orderReference}">
                ${options}
            </select>
            <button onclick="updateOrderStatus('${order.orderReference}')">Save Status</button>
        </div>
    `;
}

function displayOrders() {
    const container = document.getElementById("orderList");
    if (!container) {
        return;
    }

    container.innerHTML = "";

    if (!orders.length) {
        container.innerHTML = "<p>No orders yet.</p>";
        return;
    }

    orders.forEach((order) => {
        const items = order.items
            .map((item) => `${item.name} x${item.quantity}`)
            .join(", ");

        container.innerHTML += `
            <div class="admin-card">
                <h3>${order.orderReference}</h3>
                <p>${order.customerName || "Customer"}</p>
                <p>${order.customerPhone || "No phone"}</p>
                <p>${order.customerAddress || "No delivery area"}</p>
                <p>Status: ${order.tracking.label}</p>
                <p>Total Items: ${order.totalItems}</p>
                <p>Total: RWF ${order.total}</p>
                <p>${items}</p>
                ${renderOrderActions(order)}
            </div>
        `;
    });
}

async function loadFoods() {
    foods = await apiRequest("/api/admin/foods");
    displayFoods();
}

async function loadOrders() {
    orders = await apiRequest("/api/admin/orders");
    displayOrders();
}

async function addFood() {
    const payload = {
        name: nameInput.value.trim(),
        price: Number(priceInput.value),
        image: imageInput.value.trim(),
        restaurant: restaurantInput.value.trim(),
        category: formatCategory(categoryInput.value)
    };

    if (!payload.name || Number.isNaN(payload.price) || !payload.category) {
        alert("Please fill in name, price, and category.");
        return;
    }

    try {
        await apiRequest("/api/admin/foods", {
            method: "POST",
            body: JSON.stringify(payload)
        });
        await loadFoods();
        clearForm();
        setAdminBadgeStatus("success", `${payload.name} added. Click to review menu.`);
    } catch (error) {
        alert(error.message);
    }
}

function editFood(id) {
    const food = foods.find((item) => Number(item.id) === Number(id));
    if (!food) {
        return;
    }

    nameInput.value = food.name || "";
    priceInput.value = food.price || "";
    imageInput.value = food.image || "";
    restaurantInput.value = food.restaurant || "";
    categoryInput.value = food.category || "";
    editId = id;

    addBtn.style.display = "none";
    updateBtn.style.display = "block";

    setAdminBadgeStatus("editing", `Editing ${food.name}. Click to view menu.`);
    document.querySelector(".admin-form-card")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function updateFood() {
    const payload = {
        name: nameInput.value.trim(),
        price: Number(priceInput.value),
        image: imageInput.value.trim(),
        restaurant: restaurantInput.value.trim(),
        category: formatCategory(categoryInput.value)
    };

    if (!editId) {
        return;
    }

    try {
        await apiRequest(`/api/admin/foods/${editId}`, {
            method: "PUT",
            body: JSON.stringify(payload)
        });
        await loadFoods();
        clearForm();
        addBtn.style.display = "block";
        updateBtn.style.display = "none";
        setAdminBadgeStatus("success", `${payload.name} updated. Click to review menu.`);
        editId = null;
    } catch (error) {
        alert(error.message);
    }
}

async function deleteFood(id) {
    try {
        await apiRequest(`/api/admin/foods/${id}`, {
            method: "DELETE"
        });
        await loadFoods();
        setAdminBadgeStatus("live", "Live Menu Control");
    } catch (error) {
        alert(error.message);
    }
}

async function updateOrderStatus(orderReference) {
    const select = document.getElementById(`status-${orderReference}`);
    const status = select?.value;

    if (!status) {
        return;
    }

    try {
        await apiRequest(`/api/admin/orders/${orderReference}/status`, {
            method: "PATCH",
            body: JSON.stringify({ status })
        });
        await loadOrders();
        setAdminBadgeStatus("success", `${orderReference} updated.`);
    } catch (error) {
        alert(error.message);
    }
}

adminBadge?.addEventListener("click", () => {
    adminListHeader?.scrollIntoView({ behavior: "smooth", block: "start" });
});

document.addEventListener("DOMContentLoaded", async () => {
    const admin = await requireAdmin();
    if (!admin) {
        return;
    }

    try {
        await Promise.all([loadFoods(), loadOrders()]);
    } catch (error) {
        console.error(error);
        alert("Unable to load admin data. Make sure the backend server is running.");
    }
});

window.addFood = addFood;
window.editFood = editFood;
window.updateFood = updateFood;
window.deleteFood = deleteFood;
window.updateOrderStatus = updateOrderStatus;
