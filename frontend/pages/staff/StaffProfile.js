// Staff > Profile: same card as the user profile (pages/user/UserProfile.js).
// Name, email and contact can change. Experience and specialization
// are only shown: the admin sets those. Opened from the navbar icon.

import { apiCall } from "../../api.js";

export default {
    template: `
    <div class="mx-auto" style="max-width: 520px;">
        <router-link class="btn btn-outline-secondary btn-sm mb-3" to="/staff">&larr; Back to dashboard</router-link>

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
                <!-- set by the admin, so only shown here -->
                <div class="row g-2 mb-3 small">
                    <div class="col-6"><span class="text-muted">Experience</span><br><b>{{ extra.experience_years || 0 }} years</b></div>
                    <div class="col-6"><span class="text-muted">Specialization</span><br><b>{{ extra.specialization || "-" }}</b></div>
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
        return { username: "", form: { name: "", email: "", contact: "" }, extra: {}, error: "", message: "" };
    },

    // mounted(): calls GET /api/staff/profile
    async mounted() {
        try {
            const user = await apiCall("/api/staff/profile");
            this.username = user.username;
            this.extra = user;   // experience_years, specialization
            // "|| ''" turns null (never filled in) into an empty box
            this.form = { name: user.name || "", email: user.email || "", contact: user.contact || "" };
        } catch (e) {
            this.error = e.message;
        }
    },

    methods: {
        // save(): calls PUT /api/staff/profile
        async save() {
            this.error = "";
            this.message = "";
            try {
                await apiCall("/api/staff/profile", "PUT", this.form);
                this.message = "Profile saved.";
            } catch (e) {
                this.error = e.message;
            }
        },
    },
};
