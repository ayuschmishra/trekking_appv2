// Staff > Manage one trek: change total slots and status (Open / Closed),
// then mark it as started and later as completed.

import { apiCall } from "../../api.js";
import { statusColor } from "../../status.js";   // same colours on every page

export default {
    template: `
    <div>
        <router-link class="btn btn-outline-secondary btn-sm mb-3" to="/staff/treks">&larr; Back to my treks</router-link>
        <div v-if="error" class="alert alert-danger mt-3">{{ error }}</div>
        <div v-if="message" class="alert alert-success mt-3">{{ message }}</div>

        <div v-if="trek" class="card mt-3">
            <div class="card-body">
                <h4>{{ trek.name }} <span class="badge" :class="statusColor(trek.status)">{{ trek.status }}</span></h4>
                <p class="text-muted">
                    {{ trek.location }}, {{ trek.start_date }} to {{ trek.end_date }}.
                    Booked: {{ trek.booked_count }}, slots left: {{ trek.available_slots }}.
                </p>

                <!-- once a trek has started or finished, the server refuses changes,
                     so the form is hidden too -->
                <form v-if="!locked" @submit.prevent="save" class="row g-2 mb-3">
                    <div class="col-md-4">
                        <label class="form-label">Total slots</label>
                        <input type="number" min="1" class="form-control" v-model="totalSlots">
                    </div>
                    <div class="col-md-4">
                        <label class="form-label">Status</label>
                        <select class="form-select" v-model="status">
                            <option>Open</option>
                            <option>Closed</option>
                        </select>
                    </div>
                    <div class="col-md-4 d-flex align-items-end">
                        <button class="btn btn-success w-100">Save</button>
                    </div>
                </form>

                <button v-if="trek.status === 'Open' || trek.status === 'Closed'" class="btn btn-warning me-2" @click="start">
                    Mark as started
                </button>
                <button v-if="trek.status !== 'Completed'" class="btn btn-dark" @click="complete">
                    Mark as completed
                </button>
            </div>
        </div>
    </div>
    `,

    data() {
        return { trek: null, totalSlots: 1, status: "Open", error: "", message: "" };
    },

    computed: {
        // locked: true once the trek is Ongoing/Completed -> hides the edit form
        locked() {
            return this.trek.status === "Ongoing" || this.trek.status === "Completed";
        },
    },

    mounted() {
        this.load();
    },

    methods: {
        statusColor,   // from status.js, so the template can use it
        // load(): calls GET /api/staff/dashboard
        async load() {
            try {
                // There is no "get one trek" route for staff, so take it from the dashboard list.
                // The id comes from the URL: /staff/treks/<id>
                const data = await apiCall("/api/staff/dashboard");
                const id = Number(this.$route.params.id);
                this.trek = data.treks.find(t => t.id === id);
                if (!this.trek) {
                    this.error = "This trek is not assigned to you.";
                    return;
                }
                this.totalSlots = this.trek.total_slots;
                // "Approved" is not a choice for staff, so the dropdown starts on Open
                this.status = this.trek.status === "Closed" ? "Closed" : "Open";
            } catch (e) {
                this.error = e.message;
            }
        },

        // Runs one request, shows the result, then reloads the trek.
        async send(url, body, doneText) {
            this.error = "";
            this.message = "";
            try {
                await apiCall(url, "PUT", body);
                this.message = doneText;
                await this.load();
            } catch (e) {
                this.error = e.message;
            }
        },

        // save(): calls PUT /api/staff/treks/<id> (slots + Open/Closed)
        save() {
            this.send("/api/staff/treks/" + this.trek.id,
                { total_slots: this.totalSlots, status: this.status }, "Trek updated.");
        },

        // start(): calls PUT /api/staff/treks/<id>/start (status -> Ongoing)
        start() {
            if (!confirm("Mark this trek as started? Slots and status can't be changed after this.")) return;
            this.send("/api/staff/treks/" + this.trek.id + "/start", null, "Trek started.");
        },

        // complete(): calls PUT /api/staff/treks/<id>/complete (status -> Completed)
        complete() {
            if (!confirm("Mark this trek as completed?")) return;
            this.send("/api/staff/treks/" + this.trek.id + "/complete", null, "Trek completed.");
        },
    },
};
