// Admin > Treks: search, create, edit, delete, and assign a staff member.
// One form is used for both "add" and "edit": editingId tells which one it is.

import { apiCall } from "../../api.js";
import { statusColor } from "../../status.js";   // same colours on every page

// An empty form. A function, so every call gives a fresh copy.
function emptyForm() {
    return {
        name: "", location: "", difficulty: "Easy", duration_days: 1,
        total_slots: 10, start_date: "", end_date: "", description: "",
    };
}

export default {
    template: `
    <div>
        <router-link class="btn btn-outline-secondary btn-sm mb-3" to="/admin">&larr; Back to dashboard</router-link>
        <h3 class="mb-3">Treks</h3>
        <div v-if="error" class="alert alert-danger">{{ error }}</div>
        <div v-if="message" class="alert alert-success">{{ message }}</div>

        <!-- add / edit form -->
        <div class="card mb-4">
            <div class="card-body">
                <h5>{{ editingId ? "Edit trek #" + editingId : "Add a trek" }}</h5>
                <form @submit.prevent="save" class="row g-2">
                    <div class="col-md-4"><input class="form-control" v-model="form.name" placeholder="Name" required></div>
                    <div class="col-md-4"><input class="form-control" v-model="form.location" placeholder="Location" required></div>
                    <div class="col-md-4">
                        <select class="form-select" v-model="form.difficulty">
                            <option>Easy</option><option>Moderate</option><option>Hard</option>
                        </select>
                    </div>
                    <div class="col-md-3"><label class="form-label small">Days</label><input type="number" min="1" class="form-control" v-model="form.duration_days"></div>
                    <div class="col-md-3"><label class="form-label small">Total slots</label><input type="number" min="1" class="form-control" v-model="form.total_slots" required></div>
                    <div class="col-md-3"><label class="form-label small">Start date</label><input type="date" class="form-control" v-model="form.start_date" required></div>
                    <div class="col-md-3"><label class="form-label small">End date</label><input type="date" class="form-control" v-model="form.end_date" required></div>
                    <div class="col-12"><textarea class="form-control" v-model="form.description" placeholder="Description"></textarea></div>
                    <div class="col-12">
                        <button class="btn btn-success me-2">{{ editingId ? "Save changes" : "Add trek" }}</button>
                        <button type="button" class="btn btn-secondary" v-if="editingId" @click="cancelEdit">Cancel</button>
                    </div>
                </form>
            </div>
        </div>

        <!-- search -->
        <form class="d-flex mb-3" @submit.prevent="load">
            <input class="form-control me-2" v-model="search" placeholder="Search by name or id">
            <button class="btn btn-outline-success">Search</button>
        </form>

        <table class="table table-bordered bg-white">
            <thead class="table-dark">
                <tr><th>ID</th><th>Name</th><th>Location</th><th>Dates</th><th>Status</th><th>Slots left</th><th>Staff</th><th></th></tr>
            </thead>
            <tbody>
                <tr v-for="trek in treks" :key="trek.id">
                    <td>{{ trek.id }}</td>
                    <td>{{ trek.name }}<br><small class="text-muted">{{ trek.difficulty }}, {{ trek.duration_days }} days</small></td>
                    <td>{{ trek.location }}</td>
                    <td>{{ trek.start_date }} to {{ trek.end_date }}</td>
                    <td>
                        <span class="badge" :class="statusColor(trek.status)">{{ trek.status }}</span>
                        <!-- Pending + a staff member already set = a staff member asked for this trek -->
                        <div v-if="trek.status === 'Pending' && trek.staff_id" class="mt-1">
                            <small class="text-muted d-block">Requested by {{ trek.staff_name }}</small>
                            <button class="btn btn-sm btn-success mt-1" @click="assign(trek, trek.staff_id)">Approve</button>
                        </div>
                    </td>
                    <td>{{ trek.available_slots }} / {{ trek.total_slots }}</td>
                    <td>
                        <!-- @change runs assign() as soon as a different staff member is picked.
                             Value 0 means "nobody". -->
                        <select class="form-select form-select-sm" :value="trek.staff_id || 0" @change="assign(trek, $event.target.value)">
                            <option :value="0">-- none --</option>
                            <option v-for="s in staffList" :key="s.id" :value="s.id">{{ s.name || s.username }}</option>
                        </select>
                    </td>
                    <td class="text-nowrap">
                        <button class="btn btn-sm btn-outline-primary me-1" @click="startEdit(trek)">Edit</button>
                        <button class="btn btn-sm btn-outline-danger" @click="remove(trek)">Delete</button>
                    </td>
                </tr>
            </tbody>
        </table>
        <p v-if="treks.length === 0" class="text-muted">No treks found.</p>
    </div>
    `,

    data() {
        return {
            treks: [],
            staffList: [],      // for the "assign staff" dropdown
            search: "",
            form: emptyForm(),
            editingId: null,    // null = adding a new trek
            error: "",
            message: "",
        };
    },

    // mounted(): calls GET /api/admin/staff
    async mounted() {
        await this.load();
        try {
            // only active staff can be assigned, so leave blacklisted ones out of the dropdown
            const staff = await apiCall("/api/admin/staff");
            this.staffList = staff.filter(s => !s.is_blacklisted);
        } catch (e) {
            this.error = e.message;
        }
    },

    methods: {
        statusColor,   // from status.js, so the template can use it
        // load(): calls GET /api/admin/treks?q=<search>
        async load() {
            try {
                // encodeURIComponent makes spaces and symbols safe inside a URL
                this.treks = await apiCall("/api/admin/treks?q=" + encodeURIComponent(this.search));
            } catch (e) {
                this.error = e.message;
            }
        },

        // save(): calls PUT /api/admin/treks/<id> + POST /api/admin/treks
        async save() {
            this.error = "";
            this.message = "";
            try {
                if (this.editingId) {
                    await apiCall("/api/admin/treks/" + this.editingId, "PUT", this.form);
                    this.message = "Trek updated.";
                } else {
                    await apiCall("/api/admin/treks", "POST", this.form);
                    this.message = "Trek added.";
                }
                this.cancelEdit();
                await this.load();
            } catch (e) {
                this.error = e.message;
            }
        },

        // startEdit(): fills the form at the top with this row, so Save does a PUT (edit) not a POST (create)
        startEdit(trek) {
            this.editingId = trek.id;
            // copy only the form fields, so typing doesn't change the table row
            this.form = {
                name: trek.name, location: trek.location, difficulty: trek.difficulty,
                duration_days: trek.duration_days, total_slots: trek.total_slots,
                start_date: trek.start_date, end_date: trek.end_date, description: trek.description,
            };
            window.scrollTo(0, 0);   // the form is at the top of the page
        },

        // cancelEdit(): leaves edit mode and clears the form back to "create new"
        cancelEdit() {
            this.editingId = null;
            this.form = emptyForm();
        },

        // remove(): calls DELETE /api/admin/treks/<id>
        async remove(trek) {
            if (!confirm("Delete " + trek.name + "?")) return;
            this.error = "";
            this.message = "";
            try {
                const data = await apiCall("/api/admin/treks/" + trek.id, "DELETE");
                this.message = data.message;
                await this.load();
            } catch (e) {
                this.error = e.message;
            }
        },

        // assign(): calls PUT /api/admin/treks/<id>/assign
        async assign(trek, staffId) {
            this.error = "";
            this.message = "";
            try {
                await apiCall("/api/admin/treks/" + trek.id + "/assign", "PUT", { staff_id: Number(staffId) });
                this.message = "Staff updated for " + trek.name + ".";
                await this.load();
            } catch (e) {
                this.error = e.message;
            }
        },
    },
};
