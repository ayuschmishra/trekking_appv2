// User dashboard: counts, plus the treks I have booked right now and their status.

import { apiCall } from "../../api.js";
import { statusColor } from "../../status.js";   // same colours on every page

export default {
    template: `
    <div>
        <h3 class="mb-3">My Dashboard</h3>
        <div v-if="error" class="alert alert-danger">{{ error }}</div>

        <div class="row" v-if="stats">
            <div class="col-md-4 mb-3">
                <div class="card text-center"><div class="card-body">
                    <h2>{{ stats.available_treks }}</h2><p class="text-muted mb-0">Open treks</p>
                </div></div>
            </div>
            <div class="col-md-4 mb-3">
                <div class="card text-center"><div class="card-body">
                    <h2>{{ stats.booked_treks }}</h2><p class="text-muted mb-0">Booked by me</p>
                </div></div>
            </div>
            <div class="col-md-4 mb-3">
                <div class="card text-center"><div class="card-body">
                    <h2>{{ stats.completed_treks }}</h2><p class="text-muted mb-0">Completed</p>
                </div></div>
            </div>
        </div>

        <h5>Available treks</h5>
        <table class="table table-bordered bg-white" v-if="stats && stats.open_treks.length">
            <thead class="table-dark"><tr><th>Trek</th><th>Location</th><th>Difficulty</th><th>Days</th><th>Starts</th><th>Slots left</th></tr></thead>
            <tbody>
                <tr v-for="t in stats.open_treks" :key="t.id">
                    <td>{{ t.name }}</td>
                    <td>{{ t.location }}</td>
                    <td>{{ t.difficulty }}</td>
                    <td>{{ t.duration_days }}</td>
                    <td>{{ t.start_date }}</td>
                    <td>{{ t.available_slots }}</td>
                </tr>
            </tbody>
        </table>
        <p v-else-if="stats" class="text-muted">No treks are open for booking right now.</p>
        <p v-if="stats && stats.open_treks.length">
            <router-link class="btn btn-sm btn-success" to="/user/treks">Search and book treks</router-link>
        </p>

        <h5>My upcoming treks</h5>
        <table class="table table-bordered bg-white" v-if="stats && stats.my_treks.length">
            <thead class="table-dark"><tr><th>Trek</th><th>Location</th><th>Starts</th><th>Trek status</th><th>Payment</th></tr></thead>
            <tbody>
                <tr v-for="b in stats.my_treks" :key="b.id">
                    <td>{{ b.trek_name }}</td>
                    <td>{{ b.location }}</td>
                    <td>{{ b.start_date }}</td>
                    <td><span class="badge" :class="statusColor(b.trek_status)">{{ b.trek_status }}</span></td>
                    <td><span class="badge" :class="statusColor(b.payment_status)">{{ b.payment_status }}</span></td>
                </tr>
            </tbody>
        </table>
        <p v-else class="text-muted">
            No upcoming treks. <router-link class="btn btn-sm btn-success ms-2" to="/user/treks">Browse treks</router-link>
        </p>

        <!-- Export: starts the Celery job (jobs/tasks.py export_csv). The page does not wait
             for the file; the worker emails the user when the CSV is ready. -->
        <div class="card mt-2">
            <div class="card-body d-flex justify-content-between align-items-center">
                <div>
                    <h5 class="mb-1">Trekking history</h5>
                    <small class="text-muted">Download all your bookings as a CSV file.</small>
                </div>
                <button class="btn btn-outline-success" @click="exportCsv" :disabled="exporting">
                    {{ exporting ? "Starting..." : "Export CSV" }}
                </button>
            </div>
        </div>
        <div v-if="exportMessage" class="alert alert-info mt-3">{{ exportMessage }}</div>
    </div>
    `,
    data() {
        return { stats: null, error: "", exporting: false, exportMessage: "" };
    },
    // mounted(): calls GET /api/user/dashboard
    async mounted() {
        try {
            this.stats = await apiCall("/api/user/dashboard");
        } catch (e) {
            this.error = e.message;
        }
    },
    methods: {
        statusColor,   // from status.js, so the template can use it
        // exportCsv(): calls POST /api/user/export
        async exportCsv() {
            this.exporting = true;          // disables the button so it can't be double-clicked
            this.error = "";
            this.exportMessage = "";
            try {
                const data = await apiCall("/api/user/export", "POST");
                this.exportMessage = data.message;   // "Export started. You will receive an email..."
            } catch (e) {
                this.error = e.message;
            }
            this.exporting = false;
        },
    },
};
