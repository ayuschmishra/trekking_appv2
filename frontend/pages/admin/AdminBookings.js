// Admin > Bookings: every booking ever made (the full history), filterable by status.

import { apiCall } from "../../api.js";
import { statusColor } from "../../status.js";   // same colours on every page

export default {
    template: `
    <div>
        <router-link class="btn btn-outline-secondary btn-sm mb-3" to="/admin">&larr; Back to dashboard</router-link>
        <h3 class="mb-3">All Bookings</h3>
        <div v-if="error" class="alert alert-danger">{{ error }}</div>

        <!-- changing the dropdown reloads the list straight away -->
        <select class="form-select mb-3 w-auto" v-model="status" @change="load">
            <option value="">All statuses</option>
            <option>Booked</option>
            <option>Cancelled</option>
            <option>Completed</option>
        </select>

        <table class="table table-bordered bg-white">
            <thead class="table-dark">
                <tr><th>ID</th><th>Trekker</th><th>Trek</th><th>Trek starts</th><th>Booked on</th><th>Status</th><th>Payment</th></tr>
            </thead>
            <tbody>
                <tr v-for="b in bookings" :key="b.id">
                    <td>{{ b.id }}</td>
                    <td>{{ b.user_name }}</td>
                    <td>{{ b.trek_name }}<br><small class="text-muted">{{ b.location }}</small></td>
                    <td>{{ b.start_date }}</td>
                    <td>{{ b.booking_date }}</td>
                    <td><span class="badge" :class="statusColor(b.status)">{{ b.status }}</span></td>
                    <td><span class="badge" :class="statusColor(b.payment_status)">{{ b.payment_status }}</span></td>
                </tr>
            </tbody>
        </table>
        <p v-if="bookings.length === 0" class="text-muted">No bookings found.</p>
    </div>
    `,

    data() {
        return { bookings: [], status: "", error: "" };
    },

    mounted() {
        this.load();
    },

    methods: {
        statusColor,   // from status.js, so the template can use it
        // load(): calls GET /api/admin/bookings?status=<search>
        async load() {
            try {
                this.bookings = await apiCall("/api/admin/bookings?status=" + this.status);
            } catch (e) {
                this.error = e.message;
            }
        },
    },
};
