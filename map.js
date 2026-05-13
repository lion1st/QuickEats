const DELIVERY_ROUTE = [
    { status: "pending", coords: [-1.9441, 30.0619], label: "Kitchen" },
    { status: "confirmed", coords: [-1.9462, 30.0588], label: "Order Confirmed" },
    { status: "preparing", coords: [-1.9495, 30.0556], label: "Preparing" },
    { status: "on_the_way", coords: [-1.9528, 30.0495], label: "Driver Nearby" },
    { status: "delivered", coords: [-1.9556, 30.0418], label: "Delivered" }
];
const DELIVERY_SPEED_KMH = 24;

let deliveryMap;
let deliveryMarker;
let deliveryRouteLine;

function getRoutePoint(status) {
    return DELIVERY_ROUTE.find((point) => point.status === status) || DELIVERY_ROUTE[0];
}

function getRouteIndex(status) {
    const index = DELIVERY_ROUTE.findIndex((point) => point.status === status);
    return index >= 0 ? index : 0;
}

function toRadians(value) {
    return (value * Math.PI) / 180;
}

function getDistanceKm(fromCoords, toCoords) {
    const earthRadiusKm = 6371;
    const dLat = toRadians(toCoords[0] - fromCoords[0]);
    const dLon = toRadians(toCoords[1] - fromCoords[1]);
    const lat1 = toRadians(fromCoords[0]);
    const lat2 = toRadians(toCoords[0]);

    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.sin(dLon / 2) * Math.sin(dLon / 2) * Math.cos(lat1) * Math.cos(lat2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return earthRadiusKm * c;
}

function getRemainingDistanceKm(status) {
    const startIndex = getRouteIndex(status);
    let totalDistance = 0;

    for (let index = startIndex; index < DELIVERY_ROUTE.length - 1; index += 1) {
        totalDistance += getDistanceKm(
            DELIVERY_ROUTE[index].coords,
            DELIVERY_ROUTE[index + 1].coords
        );
    }

    return totalDistance;
}

function getEstimatedMinutes(status) {
    if (status === "delivered") {
        return 0;
    }

    const remainingDistanceKm = getRemainingDistanceKm(status);
    return Math.max(1, Math.round((remainingDistanceKm / DELIVERY_SPEED_KMH) * 60));
}

function getTrackingMetrics(status) {
    return {
        distanceKm: Number(getRemainingDistanceKm(status).toFixed(1)),
        etaMinutes: getEstimatedMinutes(status)
    };
}

function ensureMap() {
    if (deliveryMap || typeof L === "undefined") {
        return;
    }

    deliveryMap = L.map("deliveryMap", {
        zoomControl: true,
        scrollWheelZoom: true
    }).setView(DELIVERY_ROUTE[0].coords, 14);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(deliveryMap);

    deliveryRouteLine = L.polyline(
        DELIVERY_ROUTE.map((point) => point.coords),
        {
            color: "#ff6b35",
            weight: 5,
            opacity: 0.85
        }
    ).addTo(deliveryMap);

    deliveryMarker = L.marker(DELIVERY_ROUTE[0].coords).addTo(deliveryMap);
    deliveryMarker.bindPopup("Driver route preview");
}

function updateDeliveryMap(order) {
    ensureMap();

    if (!deliveryMap || !deliveryMarker) {
        return;
    }

    const routePoint = getRoutePoint(order?.tracking?.status || "pending");
    deliveryMarker.setLatLng(routePoint.coords);
    deliveryMarker.bindPopup(
        `<strong>${routePoint.label}</strong><br>${order?.orderReference || "Tracking order"}`
    );

    deliveryMap.flyTo(routePoint.coords, 15, {
        animate: true,
        duration: 1.2
    });
}

window.updateDeliveryMap = updateDeliveryMap;
window.getTrackingMetrics = getTrackingMetrics;
