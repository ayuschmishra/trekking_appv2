// Staff > My Treks: every trek the admin assigned to me, plus a form to
// request a new trek. A requested trek stays "Pending" until the admin approves it.

import { apiCall } from "../../api.js";
import { statusColor } from "../../status.js";   // same colours on every page

// An empty request form. A function, so every call gives a fresh copy.
function emptyForm() {
    return {
        name: "", location: "", difficulty: "Easy", duration_days: 1,
        total_slots: 10, start_date: "", end_date: "", description: "",
    };
}

export default {
    template: `
    <div>
        <router-link class="btn btn-outline-secondary btn-sm mb-3" to="/staff">&larr; Back to dashboard</router-link>
        <div class="d-flex justify-content-between align-items-center mb-3">
            <h3 class="mb-0">My Treks</h3>
            <button class="btn btn-success" @click="showForm = !showForm">
                {{ showForm ? "Close form" : "+ Request a New Trek" }}
            </button>
        </div>
        <div v-if="error" class="alert alert-danger">{{ error }}</div>
        <div v-if="message" class="alert alert-success">{{ message }}</div>

        <!-- request form, hidden until the button above is pressed -->
        <div class="card mb-4 shadow-sm" v-if="showForm">
            <div class="card-body">
                <h5>Request a new trek</h5>
                <p class="text-muted small">You will lead this trek. The admin has to approve it before trekkers can see it.</p>
                <form @submit.prevent="sendRequest" class="row g-2">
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
                    <div class="col-12"><button class="btn btn-success">Send request</button></div>
                </form>
            </div>
        </div>

        <div class="card shadow-sm">
            <div class="card-body">
                <table class="table table-bordered table-hover align-middle mb-0" v-if="treks.length">
                    <thead class="table-dark">
                        <tr><th>Trek</th><th>Dates</th><th>Status</th><th>Booked</th><th>Slots left</th><th></th></tr>
                    </thead>
                    <tbody>
                        <tr v-for="trek in treks" :key="trek.id">
                            <td>{{ trek.name }}<br><small class="text-muted">{{ trek.location }}, {{ trek.difficulty }}</small></td>
                            <td>{{ trek.start_date }} to {{ trek.end_date }}</td>
                            <td>
                                <span class="badge" :class="statusColor(trek.status)">{{ trek.status === "Pending" ? "Waiting approval" : trek.status }}</span>
                            </td>
                            <td>{{ trek.booked_count }}</td>
                            <td>{{ trek.available_slots }} / {{ trek.total_slots }}</td>
                            <td class="text-nowrap">
                                <!-- a Pending trek can't be managed until the admin approves it -->
                                <template v-if="trek.status !== 'Pending'">
                                    <router-link class="btn btn-sm btn-outline-primary me-1" :to="'/staff/treks/' + trek.id">Manage</router-link>
                                    <router-link class="btn btn-sm btn-outline-success" :to="'/staff/treks/' + trek.id + '/participants'">Participants</router-link>
                                </template>
                            </td>
                        </tr>
                    </tbody>
                </table>
                <p v-else class="text-muted text-center py-4 mb-0">No treks assigned to you yet.</p>
            </div>
        </div>
    </div>
    `,
    data() {
        return { treks: [], form: emptyForm(), showForm: false, error: "", message: "" };
    },
    async mounted() {
        // the dashboard's "Request a New Trek" link adds ?request=1 to open the form straight away
        this.showForm = this.$route.query.request === "1";
        await this.load();
    },
    methods: {
        statusColor,   // from status.js, so the template can use it
        // load(): calls GET /api/staff/dashboard
        async load() {
            try {
                const data = await apiCall("/api/staff/dashboard");   // same list the dashboard uses
                this.treks = data.treks;
            } catch (e) {
                this.error = e.message;
            }
        },
        // sendRequest(): calls POST /api/staff/treks
        async sendRequest() {
            this.error = "";
            this.message = "";
            try {
                await apiCall("/api/staff/treks", "POST", this.form);
                this.message = "Request sent. The admin will approve it.";
                this.form = emptyForm();
                this.showForm = false;
                await this.load();
            } catch (e) {
                this.error = e.message;
            }
        },
    },
};
