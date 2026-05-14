let cart = JSON.parse(localStorage.getItem("cart") || "[]");
let currentPage = 1;
const itemsPerPage = 6;
const orderDetailsKey = "orderDetails";
const API_BASE = window.API_BASE || "http://localhost:3001";
let foodsCache = [];

// Error logging
window.appErrors = [];

function getOrderDetails() {
    return JSON.parse(localStorage.getItem(orderDetailsKey) || "null");
}

function hasOrderDetails() {
    const details = getOrderDetails();
    return Boolean(details && details.fullName && details.phone && details.email && details.address);
}

function showOrderRequirement(message) {
    const msg = document.getElementById("msg");
    const orderSection = document.querySelector(".contact");

    if (msg) {
        msg.textContent = message;
        msg.style.color = "red";
        msg.classList.add("is-visible");
    }

    orderSection?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function loadSavedOrderDetails() {
    const details = getOrderDetails();
    if (!details) {
        return;
    }

    document.getElementById("fullName").value = details.fullName || "";
    document.getElementById("phone").value = details.phone || "";
    document.getElementById("email").value = details.email || "";
    document.getElementById("address").value = details.address || "";
}

function resetOrderForm() {
    document.getElementById("fullName").value = "";
    document.getElementById("phone").value = "";
    document.getElementById("email").value = "";
    document.getElementById("address").value = "";
    localStorage.removeItem(orderDetailsKey);

    const msg = document.getElementById("msg");
    if (msg) {
        msg.textContent = "";
        msg.classList.remove("is-visible");
    }
}

function showCheckoutPrompt() {
    const prompt = document.getElementById("checkoutPrompt");

    if (!prompt) {
        window.location.href = "cart.html";
        return;
    }

    prompt.classList.add("is-visible");
    window.setTimeout(() => {
        window.location.href = "cart.html";
    }, 1200);
}

function placeCheckoutPrompt() {
    const prompt = document.getElementById("checkoutPrompt");
    const orderSection = document.querySelector(".contact");
    if (prompt && orderSection) {
        orderSection.appendChild(prompt);
    }
}

function renderPagination(list, totalPages) {
    const pagination = document.getElementById("pagination");
    if (!pagination) {
        return;
    }

    pagination.innerHTML = "";

    for (let pageIndex = 1; pageIndex <= totalPages; pageIndex += 1) {
        const button = document.createElement("button");
        button.textContent = pageIndex;
        button.className = pageIndex === currentPage ? "active-page" : "";
        button.addEventListener("click", () => displayFoods(list, pageIndex));
        pagination.appendChild(button);
    }
}

function displayFoods(list = foodsCache, page = 1) {
    const container = document.getElementById("foodList");
    const pagination = document.getElementById("pagination");

    if (!container) {
        return;
    }

    container.innerHTML = "";

    if (!list.length) {
        container.innerHTML = "<p>No foods available yet.</p>";
        if (pagination) {
            pagination.innerHTML = "";
        }
        return;
    }

    const totalPages = Math.ceil(list.length / itemsPerPage);
    currentPage = page;
    const start = (page - 1) * itemsPerPage;
    const paginatedFoods = list.slice(start, start + itemsPerPage);

    paginatedFoods.forEach((food) => {
        container.innerHTML += `
            <div class="card">
                <img src="${food.image}" alt="${food.name}">
                <div class="card-content">
                    <h3>${food.name}</h3>
                    <p>${food.restaurant || ""}</p>
                    <p class="price">RWF ${food.price}</p>
                    <button onclick="addToCart(${food.id})">Add to Cart</button>
                </div>
            </div>
        `;
    });

    renderPagination(list, totalPages);
}

async function fetchFoods() {
    const container = document.getElementById("foodList");

    try {
        const response = await fetch(`${API_BASE}/api/foods`);

        if (!response.ok) {
            throw new Error("Failed to load foods from backend.");
        }

        foodsCache = await response.json();
        console.log("Loaded foods from backend API");
    } catch (error) {
        console.log("Backend not available, using local food data instead.", error);
        foodsCache = (typeof window.DEFAULT_FOODS !== 'undefined' && Array.isArray(window.DEFAULT_FOODS)) ? window.DEFAULT_FOODS : [];
    }

    if (!foodsCache || foodsCache.length === 0) {
        if (container) {
            container.innerHTML = "<p>Unable to load foods. Please ensure data.js is loaded.</p>";
        }
        return;
    }

    displayFoods(foodsCache, 1);
}

function filterCategory(category) {
    if (category === "All") {
        displayFoods(foodsCache, 1);
        return;
    }

    displayFoods(foodsCache.filter((food) => food.category === category), 1);
}

function addToCart(id) {
    if (!hasOrderDetails()) {
        showOrderRequirement("Please fill in and submit the Place order form before adding items to cart.");
        return;
    }

    const orderDetails = getOrderDetails();
    const item = foodsCache.find((food) => Number(food.id) === Number(id));

    if (!item) {
        alert("Item not found.");
        return;
    }

    const quantityInput = window.prompt("How many items do you need?", "1");
    if (quantityInput === null) {
        return;
    }

    const quantity = Number.parseInt(quantityInput, 10);
    if (!Number.isInteger(quantity) || quantity <= 0) {
        alert("Please enter a valid item quantity.");
        return;
    }

    cart.push({
        ...item,
        quantity,
        client: {
            fullName: orderDetails.fullName,
            phone: orderDetails.phone,
            address: orderDetails.address
        }
    });

    localStorage.setItem("cart", JSON.stringify(cart));
    resetOrderForm();
    showCheckoutPrompt();
}

function submitContact() {
    const fullName = document.getElementById("fullName");
    const phone = document.getElementById("phone");
    const email = document.getElementById("email");
    const address = document.getElementById("address");
    const msg = document.getElementById("msg");

    if (!fullName.value.trim() || !phone.value.trim() || !email.value.trim() || !address.value.trim()) {
        msg.textContent = "Please fill in all fields.";
        msg.style.color = "red";
        msg.classList.add("is-visible");
        return;
    }

    localStorage.setItem(
        orderDetailsKey,
        JSON.stringify({
            fullName: fullName.value.trim(),
            phone: phone.value.trim(),
            email: email.value.trim(),
            address: address.value.trim()
        })
    );

    msg.textContent = "Order details saved. You can now add food to cart.";
    msg.style.color = "green";
    msg.classList.add("is-visible");
}

document.getElementById("search")?.addEventListener("input", (event) => {
    const value = event.target.value.toLowerCase();
    const filtered = foodsCache.filter((food) => {
        return (
            String(food.name || "").toLowerCase().includes(value) ||
            String(food.restaurant || "").toLowerCase().includes(value)
        );
    });

    displayFoods(filtered, 1);
});

// Initialize when page is ready
function initializeApp() {
    try {
        placeCheckoutPrompt();
        loadSavedOrderDetails();
        fetchFoods();
    } catch (error) {
        console.error("Error initializing app:", error);
        window.appErrors.push(error.message);
    }
}

// Multiple initialization strategies to ensure it runs
if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeApp);
} else {
    // Page already loaded
    setTimeout(initializeApp, 100);
}

// Also try to initialize on load
window.addEventListener("load", initializeApp);

// Ensure functions are globally available
window.filterCategory = filterCategory;
window.addToCart = addToCart;
window.submitContact = submitContact;
window.displayFoods = displayFoods;
window.loadSavedOrderDetails = loadSavedOrderDetails;
window.fetchFoods = fetchFoods;
window.initializeApp = initializeApp;
