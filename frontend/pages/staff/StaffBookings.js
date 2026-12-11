// Staff > Participants Booking: every booking on every trek assigned to me.
// The trek and status filters run here in the browser on the loaded list.

import { apiCall } from "../../api.js";
import { statusColor } from "../../status.js";   // same colours on every page

export default {
    template: `
    <div>
        <router-link class="btn btn-outline-secondary btn-sm mb-3" to="/staff">&larr; Back to dashboard</router-link>
        <!-- heading on the left, the two small filters on the right of the same line -->
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            <h3 class="mb-0">Participants Booking</h3>
            <div class="d-flex gap-2">
                <select class="form-select form-select-sm w-auto" v-model="trekFilter">
                    <option value="">All my treks</option>
                    <option v-for="name in trekNames" :key="name" :value="name">{{ name }}</option>
                </select>
                <select class="form-select form-select-sm w-auto" v-model="statusFilter">
                    <option value="">All statuses</option>
                    <option>Booked</option><option>Completed</option><option>Cancelled</option>
                </select>
            </div>
        </div>
        <div v-if="error" class="alert alert-danger">{{ error }}</div>

        <div class="card shadow-sm">
            <div class="card-body">
                <table class="table table-bordered table-hover align-middle mb-0" v-if="shown.length">
                    <thead class="table-dark">
                        <tr><th>#</th><th>Trekker</th><th>Trek</th><th>Booked on</th><th>Status</th><th>Payment</th><th>Action</th></tr>
                    </thead>
                    <tbody>
                        <tr v-for="b in shown" :key="b.id">
                            <td>{{ b.id }}</td>
                            <td>{{ b.user_name }}</td>
                            <td>{{ b.trek_name }}<br><small class="text-muted">starts {{ b.start_date }}</small></td>
                            <td>{{ b.booking_date }}</td>
                            <td><span class="badge" :class="statusColor(b.status)">{{ b.status }}</span></td>
                            <td><span class="badge" :class="statusColor(b.payment_status)">{{ b.payment_status }}</span></td>
                            <td class="text-nowrap">
                                <!-- switches Paid <-> Pending; no button on cancelled bookings -->
                                <button v-if="b.status !== 'Cancelled'" class="btn btn-sm btn-outline-secondary" @click="togglePayment(b)">
                                    {{ b.payment_status === 'Paid' ? 'Mark unpaid' : 'Mark paid' }}
                                </button>
                            </td>
                        </tr>
                    </tbody>
                </table>
                <p v-else class="text-muted text-center py-4 mb-0">No bookings found.</p>
            </div>
        </div>
    </div>
    `,
    data() {
        return { bookings: [], trekFilter: "", statusFilter: "", error: "" };
    },
    computed: {
        // every trek name once, for the dropdown (a Set drops duplicates)
        trekNames() {
            return [...new Set(this.bookings.map(b => b.trek_name))];
        },
        // the bookings that match both filters
        shown() {
            return this.bookings.filter(b =>
                (!this.trekFilter || b.trek_name === this.trekFilter) &&
                (!this.statusFilter || b.status === this.statusFilter)
            );
        },
    },
    // mounted(): calls GET /api/staff/bookings
    async mounted() {
        try {
            this.bookings = await apiCall("/api/staff/bookings");
        } catch (e) {
            this.error = e.message;
        }
    },
    methods: {
        statusColor,   // from status.js, so the template can use it
        // togglePayment(): calls PUT /api/staff/bookings/<id>/payment
        async togglePayment(b) {
            this.error = "";
            try {
                const updated = await apiCall("/api/staff/bookings/" + b.id + "/payment", "PUT");
                b.payment_status = updated.payment_status;
            } catch (e) {
                this.error = e.message;
            }
        },
    },
};
