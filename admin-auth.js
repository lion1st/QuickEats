const signupForm = document.getElementById("adminSignupForm");
const loginForm = document.getElementById("adminLoginForm");

if (signupForm) {
    signupForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const payload = {
            name: document.getElementById("name").value.trim(),
            email: document.getElementById("email").value.trim().toLowerCase(),
            password: document.getElementById("password").value.trim()
        };

        if (!payload.name || !payload.email || !payload.password) {
            alert("Please fill in all fields.");
            return;
        }

        try {
            const session = await apiRequest("/api/admin/signup", {
                method: "POST",
                body: JSON.stringify(payload),
                skipAuth: true
            });

            setAdminSession(session);
            window.location.href = "admin.html";
        } catch (error) {
            alert(error.message);
        }
    });
}

if (loginForm) {
    loginForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const payload = {
            email: document.getElementById("email").value.trim().toLowerCase(),
            password: document.getElementById("password").value.trim()
        };

        if (!payload.email || !payload.password) {
            alert("Please fill in all fields.");
            return;
        }

        try {
            const session = await apiRequest("/api/admin/login", {
                method: "POST",
                body: JSON.stringify(payload),
                skipAuth: true
            });

            setAdminSession(session);
            window.location.href = "admin.html";
        } catch (error) {
            alert(error.message);
        }
    });
}
