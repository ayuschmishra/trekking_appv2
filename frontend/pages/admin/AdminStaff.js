// Admin > Staff: search, create a staff account, edit details, blacklist / un-blacklist.
// Staff never register themselves; this page is the only way a staff account is made.

import { apiCall } from "../../api.js";

// emptyForm(): a blank "create staff" form. Used at start, after Save and on Cancel.
function emptyForm() {
    return {
        username: "", password: "", name: "", email: "", contact: "",
        experience_years: 0, specialization: "",
    };
}

export default {
    template: `
    <div>
        <router-link class="btn btn-outline-secondary btn-sm mb-3" to="/admin">&larr; Back to dashboard</router-link>
        <h3 class="mb-3">Staff</h3>
        <div v-if="error" class="alert alert-danger">{{ error }}</div>
        <div v-if="message" class="alert alert-success">{{ message }}</div>

        <div class="card mb-4">
            <div class="card-body">
                <h5>{{ editingId ? "Edit staff #" + editingId : "Add a staff member" }}</h5>
                <form @submit.prevent="save" class="row g-2">
                    <!-- username and password are only set when the account is created -->
                    <template v-if="!editingId">
                        <div class="col-md-6"><input class="form-control" v-model="form.username" placeholder="Username" required></div>
                        <div class="col-md-6"><input type="password" class="form-control" v-model="form.password" placeholder="Password" required></div>
                    </template>
                    <div class="col-md-4"><input class="form-control" v-model="form.name" placeholder="Full name"></div>
                    <div class="col-md-4"><input type="email" class="form-control" v-model="form.email" placeholder="Email"></div>
                    <div class="col-md-4"><input class="form-control" v-model="form.contact" placeholder="Contact"></div>
                    <div class="col-md-4"><label class="form-label small">Experience (years)</label><input type="number" min="0" class="form-control" v-model="form.experience_years"></div>
                    <div class="col-md-8"><label class="form-label small">Specialization</label><input class="form-control" v-model="form.specialization"></div>
                    <div class="col-12">
                        <button class="btn btn-success me-2">{{ editingId ? "Save changes" : "Create account" }}</button>
                        <button type="button" class="btn btn-secondary" v-if="editingId" @click="cancelEdit">Cancel</button>
                    </div>
                </form>
            </div>
        </div>

        <form class="d-flex mb-3" @submit.prevent="load">
            <input class="form-control me-2" v-model="search" placeholder="Search by name, username or id">
            <button class="btn btn-outline-success">Search</button>
        </form>

        <table class="table table-bordered bg-white">
            <thead class="table-dark">
                <tr><th>ID</th><th>Name</th><th>Contact</th><th>Experience</th><th>Treks</th><th>Status</th><th></th></tr>
            </thead>
            <tbody>
                <tr v-for="s in staff" :key="s.id">
                    <td>{{ s.id }}</td>
                    <td>{{ s.name || "-" }}<br><small class="text-muted">{{ s.username }}</small></td>
                    <td>{{ s.email }}<br>{{ s.contact }}</td>
                    <td>{{ s.experience_years }} yrs, {{ s.specialization }}</td>
                    <td>{{ s.assigned_treks.join(", ") || "-" }}</td>
                    <td>
                        <span class="badge" :class="s.is_blacklisted ? 'bg-danger' : 'bg-success'">{{ s.status }}</span>
                    </td>
                    <td class="text-nowrap">
                        <button class="btn btn-sm btn-outline-primary me-1" @click="startEdit(s)">Edit</button>
                        <button class="btn btn-sm" :class="s.is_blacklisted ? 'btn-outline-success' : 'btn-outline-danger'" @click="toggleBlacklist(s)">
                            {{ s.is_blacklisted ? "Unblock" : "Blacklist" }}
                        </button>
                    </td>
                </tr>
            </tbody>
        </table>
        <p v-if="staff.length === 0" class="text-muted">No staff found.</p>
    </div>
    `,

    data() {
        return { staff: [], search: "", form: emptyForm(), editingId: null, error: "", message: "" };
    },

    mounted() {
        this.load();
    },

    methods: {
        // load(): calls GET /api/admin/staff?q=<search>
        async load() {
            try {
                this.staff = await apiCall("/api/admin/staff?q=" + encodeURIComponent(this.search));
            } catch (e) {
                this.error = e.message;
            }
        },

        // save(): calls PUT /api/admin/staff/<id> + POST /api/admin/staff
        async save() {
            this.error = "";
            this.message = "";
            try {
                if (this.editingId) {
                    await apiCall("/api/admin/staff/" + this.editingId, "PUT", this.form);
                    this.message = "Staff details updated.";
                } else {
                    await apiCall("/api/admin/staff", "POST", this.form);
                    this.message = "Staff account created. They can log in now.";
                }
                this.cancelEdit();
                await this.load();
            } catch (e) {
                this.error = e.message;
            }
        },

        // startEdit(): fills the form at the top with this row, so Save does a PUT (edit) not a POST (create)
        startEdit(s) {
            this.editingId = s.id;
            this.form = {
                name: s.name || "", email: s.email || "", contact: s.contact || "",
                experience_years: s.experience_years, specialization: s.specialization || "",
            };
            window.scrollTo(0, 0);
        },

        // cancelEdit(): leaves edit mode and clears the form back to "create new"
        cancelEdit() {
            this.editingId = null;
            this.form = emptyForm();
        },

        // toggleBlacklist(): calls PUT /api/admin/blacklist/<id>
        async toggleBlacklist(s) {
            this.error = "";
            this.message = "";
            try {
                await apiCall("/api/admin/blacklist/" + s.id, "PUT");
                await this.load();
            } catch (e) {
                this.error = e.message;
            }
        },
    },
};
