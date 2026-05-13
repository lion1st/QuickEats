const API_BASE =
    window.location.protocol === "file:"
        ? "http://localhost:3001"
        : window.location.origin;
const ADMIN_TOKEN_KEY = "adminSessionToken";

function getAdminToken() {
    return localStorage.getItem(ADMIN_TOKEN_KEY) || "";
}

function getCurrentUser() {
    return JSON.parse(localStorage.getItem("currentUser") || "null");
}

function setCurrentUser(user) {
    localStorage.setItem("currentUser", JSON.stringify(user));
}

function setAdminSession(session) {
    localStorage.setItem(ADMIN_TOKEN_KEY, session.token);
    setCurrentUser(session.admin);
}

function clearAdminSession() {
    localStorage.removeItem(ADMIN_TOKEN_KEY);
    localStorage.removeItem("currentUser");
}

async function apiRequest(endpoint, options = {}) {
    const token = getAdminToken();
    const headers = {
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(options.headers || {})
    };

    if (token && !options.skipAuth) {
        headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(`${API_BASE}${endpoint}`, {
        ...options,
        headers
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new Error(data.error || "Request failed.");
    }

    return data;
}

async function loadAdminSession() {
    if (!getAdminToken()) {
        clearAdminSession();
        return null;
    }

    try {
        const session = await apiRequest("/api/admin/session");
        setAdminSession(session);
        return session.admin;
    } catch (error) {
        clearAdminSession();
        return null;
    }
}

async function requireAdmin() {
    const admin = await loadAdminSession();

    if (!admin || admin.role !== "admin") {
        clearAdminSession();
        window.location.href = "admin-login.html";
        return null;
    }

    return admin;
}

async function logout() {
    try {
        if (getAdminToken()) {
            await apiRequest("/api/admin/logout", {
                method: "POST"
            });
        }
    } catch (error) {
        console.error(error);
    } finally {
        clearAdminSession();
        window.location.href = "admin-login.html";
    }
}

window.API_BASE = API_BASE;
window.apiRequest = apiRequest;
window.getCurrentUser = getCurrentUser;
window.setAdminSession = setAdminSession;
window.clearAdminSession = clearAdminSession;
window.requireAdmin = requireAdmin;
window.logout = logout;
