const API_BASE =
    window.location.protocol === "file:"
        ? "http://localhost:3001"
        : window.location.origin;
let pollingId = null;

function setLookupMessage(message, color = "red") {
    const element = document.getElementById("trackingLookupMessage");
    if (!element) {
        return;
    }

    element.textContent = message;
    element.style.color = color;
    element.classList.toggle("is-visible", Boolean(message));
}

function updateTrackingView(order) {
    const statusEl = document.getElementById("trackingStatus");
    const progressEl = document.getElementById("trackingProgress");
    const referenceEl = document.getElementById("trackingReference");
    const customerEl = document.getElementById("trackingCustomer");
    const addressEl = document.getElementById("trackingAddress");
    const summaryEl = document.getElementById("trackingSummary");
    const distanceEl = document.getElementById("trackingDistance");
    const etaEl = document.getElementById("trackingEta");

    if (!statusEl || !progressEl) {
        return;
    }

    statusEl.textContent = order.tracking.label;
    progressEl.style.width = `${order.tracking.progress}%`;

    if (referenceEl) {
        referenceEl.textContent = `Order Reference: ${order.orderReference}`;
    }
    if (customerEl) {
        customerEl.textContent = `Customer: ${order.customerName || "Unknown customer"}`;
    }
    if (addressEl) {
        addressEl.textContent = `Delivery Area: ${order.customerAddress || "No area provided"}`;
    }
    if (summaryEl) {
        summaryEl.textContent = `Items: ${order.totalItems} | Total: RWF ${order.total}`;
    }

    if (typeof window.getTrackingMetrics === "function") {
        const metrics = window.getTrackingMetrics(order.tracking.status);

        if (distanceEl) {
            distanceEl.textContent = `${metrics.distanceKm} km`;
        }

        if (etaEl) {
            etaEl.textContent =
                metrics.etaMinutes === 0 ? "Delivered" : `${metrics.etaMinutes} min`;
        }
    }

    if (typeof window.updateDeliveryMap === "function") {
        window.updateDeliveryMap(order);
    }
}

async function fetchOrder(orderReference, silent = false) {
    try {
        const response = await fetch(`${API_BASE}/api/orders/${encodeURIComponent(orderReference)}`);
        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            throw new Error(data.error || "Order not found.");
        }

        localStorage.setItem("lastOrderReference", orderReference);
        document.getElementById("orderReferenceInput").value = orderReference;
        updateTrackingView(data);
        setLookupMessage(silent ? "" : "Tracking updated.", "green");
    } catch (error) {
        if (!silent) {
            setLookupMessage(error.message, "red");
        }
    }
}

function getInitialOrderReference() {
    const params = new URLSearchParams(window.location.search);
    return params.get("orderReference") || localStorage.getItem("lastOrderReference") || "";
}

function startPolling(orderReference) {
    if (pollingId) {
        window.clearInterval(pollingId);
    }

    pollingId = window.setInterval(() => {
        fetchOrder(orderReference, true);
    }, 10000);
}

function loadTrackingFromInput() {
    const orderReference = document.getElementById("orderReferenceInput").value.trim();
    if (!orderReference) {
        setLookupMessage("Enter an order reference first.");
        return;
    }

    fetchOrder(orderReference);
    startPolling(orderReference);
}

document.addEventListener("DOMContentLoaded", () => {
    const initialOrderReference = getInitialOrderReference();
    if (!initialOrderReference) {
        setLookupMessage("Enter your order reference to start tracking.", "black");
        return;
    }

    document.getElementById("orderReferenceInput").value = initialOrderReference;
    fetchOrder(initialOrderReference, true);
    startPolling(initialOrderReference);
});

window.loadTrackingFromInput = loadTrackingFromInput;
