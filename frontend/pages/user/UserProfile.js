// User > Profile: change name, email and contact. Username cannot be changed.
// Opened from the profile icon in the navbar.

import { apiCall } from "../../api.js";

export default {
    template: `
    <div class="mx-auto" style="max-width: 520px;">
        <router-link class="btn btn-outline-secondary btn-sm mb-3" to="/user">&larr; Back to dashboard</router-link>

        <div class="card shadow-sm">
            <!-- card header: big initial letter + name, like a profile badge -->
            <div class="card-header bg-success text-white d-flex align-items-center">
                <!-- dark green circle with a yellow letter (text-warning = Bootstrap yellow) -->
                <div class="rounded-circle border border-2 border-warning text-warning fw-bold d-flex align-items-center justify-content-center me-3"
                     style="width: 48px; height: 48px; font-size: 1.4rem; background-color: #0f5132;">
                    {{ (form.name || username || "?").charAt(0).toUpperCase() }}
                </div>
                <div>
                    <h5 class="mb-0">{{ form.name || username }}</h5>
                    <small>@{{ username }}</small>
                </div>
            </div>

            <div class="card-body">
                <div v-if="error" class="alert alert-danger">{{ error }}</div>
                <div v-if="message" class="alert alert-success">{{ message }}</div>
                <!-- emails (reminders, CSV export) only reach users who fill this in -->
                <div v-if="!form.email && !error" class="alert alert-warning py-2 small">
                    Add your email to get trek reminders and your CSV export.
                </div>

                <form @submit.prevent="save">
                    <div class="mb-3">
                        <label class="form-label">Username</label>
                        <input class="form-control" :value="username" disabled>
                    </div>
                    <div class="mb-3">
                        <label class="form-label">Name</label>
                        <input class="form-control" v-model="form.name">
                    </div>
                    <div class="mb-3">
                        <label class="form-label">Email</label>
                        <input type="email" class="form-control" v-model="form.email">
                    </div>
                    <div class="mb-3">
                        <label class="form-label">Contact</label>
                        <input class="form-control" v-model="form.contact">
                    </div>
                    <button class="btn btn-success w-100">Save</button>
                </form>
            </div>
        </div>
    </div>
    `,

    data() {
        return { username: "", form: { name: "", email: "", contact: "" }, error: "", message: "" };
    },

    // mounted(): calls GET /api/user/profile
    async mounted() {
        try {
            const user = await apiCall("/api/user/profile");
            this.username = user.username;
            // "|| ''" turns null (never filled in) into an empty box
            this.form = { name: user.name || "", email: user.email || "", contact: user.contact || "" };
        } catch (e) {
            this.error = e.message;
        }
    },

    methods: {
        // save(): calls PUT /api/user/profile
        async save() {
            this.error = "";
            this.message = "";
            try {
                await apiCall("/api/user/profile", "PUT", this.form);
                this.message = "Profile saved.";
            } catch (e) {
                this.error = e.message;
            }
        },
    },
};
