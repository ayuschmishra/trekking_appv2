// Login page: sends username + password to /api/login, saves the token and role,
// then opens that role's dashboard (/admin, /staff or /user).

import { apiCall } from "../api.js";

export default {
    template: `
        <div class="container mt-5" style="max-width: 450px;">
            <h2 class="mb-4">Login</h2>

            <div v-if="error" class="alert alert-danger">
                {{ error }}
            </div>

            <form @submit.prevent="login">

                <div class="mb-3">
                    <label class="form-label">Username</label>
                    <input
                        type="text"
                        class="form-control"
                        v-model="username"
                        required
                    >
                </div>

                <div class="mb-3">
                    <label class="form-label">Password</label>
                    <input
                        type="password"
                        class="form-control"
                        v-model="password"
                        required
                    >
                </div>

                <button type="submit" class="btn btn-primary w-100">
                    Login
                </button>

            </form>

            <p class="mt-3">
                Don't have an account?
                <router-link to="/register">Register here</router-link>
            </p>
        </div>
    `,

    data() {
        return {
            username: "",
            password: "",
            error: ""
        };
    },

    methods: {
        async login() {
            try {
                // Send username and password to the backend.
                const data = await apiCall("/api/login", "POST", {
                    username: this.username,
                    password: this.password
                });

                // Save the token and role in browser storage.
                localStorage.setItem("token", data.access_token);
                localStorage.setItem("role", data.role);

                // Go to the dashboard based on the user's role.
                this.$router.push("/" + data.role);

            } catch (e) {
                // Show the error returned by the backend.
                this.error = e.message;
            }
        }
    }
};
