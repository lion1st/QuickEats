const API_BASE = window.API_BASE || "http://localhost:3001";

function getCart() {
    return JSON.parse(localStorage.getItem("cart") || "[]");
}

function getSavedOrderDetails() {
    return JSON.parse(localStorage.getItem("orderDetails") || "{}");
}

function saveCart(cart) {
    localStorage.setItem("cart", JSON.stringify(cart));
    window.dispatchEvent(new Event("cartUpdated"));
}

function displayCart() {
    const cart = getCart();
    const container = document.getElementById("cartList");
    const totalEl = document.getElementById("cartTotal");

    if (!container || !totalEl) {
        return;
    }

    container.innerHTML = "";

    if (!cart.length) {
        container.innerHTML = "<p>Your cart is empty.</p>";
        totalEl.textContent = "Total Items: 0 | Total: RWF 0";
        return;
    }

    let total = 0;
    let totalItems = 0;
    const savedOrderDetails = getSavedOrderDetails();

    cart.forEach((item, index) => {
        const quantity = Number(item.quantity) || 1;
        const itemPrice = Number(item.price) || 0;
        const itemTotal = itemPrice * quantity;

        total += itemTotal;
        totalItems += quantity;

        const client = item.client || savedOrderDetails;
        container.innerHTML += `
            <div class="cart-card">
                <img src="${item.image}" alt="${item.name}">
                <div class="cart-card-content">
                    <h3>${item.name}</h3>
                    <p>${item.restaurant || ""}</p>
                    <p>Price: RWF ${item.price}</p>
                    <p>Quantity: ${quantity}</p>
                    <p>Item Total: RWF ${itemTotal}</p>
                    <p>Client Name: ${client.fullName || "Not provided"}</p>
                    <p>Phone Number: ${client.phone || "Not provided"}</p>
                    <p>Delivery Area: ${client.address || "Not provided"}</p>
                    <button onclick="removeFromCart(${index})">Remove</button>
                </div>
            </div>
        `;
    });

    totalEl.textContent = `Total Items: ${totalItems} | Total: RWF ${total}`;
}

function removeFromCart(index) {
    const cart = getCart();
    cart.splice(index, 1);
    saveCart(cart);
    displayCart();
}

function clearCart() {
    saveCart([]);
    displayCart();
}

async function checkout() {
    const cart = getCart();
    if (!cart.length) {
        alert("Your cart is empty.");
        return;
    }

    const savedOrderDetails = getSavedOrderDetails();
    if (
        !savedOrderDetails.fullName ||
        !savedOrderDetails.email ||
        !savedOrderDetails.phone ||
        !savedOrderDetails.address
    ) {
        alert("Please go back and fill in your full order details before checking out.");
        window.location.href = "index.html";
        return;
    }

    const orderReference = `QE-${Date.now()}`;
    const orderPayload = {
        orderReference,
        customerName: savedOrderDetails.fullName.trim(),
        customerEmail: savedOrderDetails.email || "",
        customerPhone: savedOrderDetails.phone || "",
        customerAddress: savedOrderDetails.address || "",
        items: cart.map((item) => ({
            id: item.id,
            name: item.name,
            restaurant: item.restaurant,
            price: Number(item.price) || 0,
            quantity: Number(item.quantity) || 1
        })),
        total: cart.reduce((sum, item) => sum + ((Number(item.price) || 0) * (Number(item.quantity) || 1)), 0),
        totalItems: cart.reduce((sum, item) => sum + (Number(item.quantity) || 1), 0)
    };

    try {
        const response = await fetch(`${API_BASE}/api/orders`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(orderPayload)
        });

        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
            throw new Error(data.error || "Failed to create order.");
        }

        localStorage.setItem("lastOrderReference", orderReference);
        clearCart();

        if (data.emailSent === false && data.emailError) {
            alert(data.emailError);
        } else {
            alert("Order placed successfully.");
        }
    } catch (error) {
        console.error(error);
        alert("Unable to save order. Make sure the backend server is running on http://localhost:3001.");
        return;
    }

    window.location.href = `tracking.html?orderReference=${encodeURIComponent(orderReference)}`;
}

window.addEventListener("cartUpdated", displayCart);
document.addEventListener("DOMContentLoaded", displayCart);

window.removeFromCart = removeFromCart;
window.clearCart = clearCart;
window.checkout = checkout;
