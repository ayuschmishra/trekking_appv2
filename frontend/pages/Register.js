// Register page (trekkers only): sends the form to /api/register, then opens the login page.

import { apiCall } from "../api.js";

export default {
    template: `
        <div class="container mt-5" style="max-width: 450px;">
            <h2 class="mb-4">Register</h2>

            <div v-if="error" class="alert alert-danger">
                {{ error }}
            </div>

            <form @submit.prevent="register">

                <div class="mb-3">
                    <label class="form-label">Name</label>
                    <input
                        type="text"
                        class="form-control"
                        v-model="name"
                        required
                    >
                </div>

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
                    Register
                </button>

            </form>

            <p class="mt-3">
                Already have an account?
                <router-link to="/login">Login here</router-link>
            </p>
        </div>
    `,

    data() {
        return {
            name: "",
            username: "",
            password: "",
            error: ""
        };
    },

    methods: {
        async register() {
            try {
                // Send registration details to the backend.
                await apiCall("/api/register", "POST", {
                    name: this.name,
                    username: this.username,
                    password: this.password
                });

                // Go to login after successful registration.
                this.$router.push("/login");

            } catch (e) {
                // Show the error if registration fails.
                this.error = e.message;
            }
        }
    }
};
