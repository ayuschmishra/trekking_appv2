// User > My bookings: full trekking history, newest first.

import { apiCall } from "../../api.js";
import { statusColor } from "../../status.js";   // same colours on every page

export default {
    template: `
    <div>
        <router-link class="btn btn-outline-secondary btn-sm mb-3" to="/user">&larr; Back to dashboard</router-link>
        <h3 class="mb-3">My Bookings</h3>
        <div v-if="error" class="alert alert-danger">{{ error }}</div>
        <div v-if="message" class="alert alert-success">{{ message }}</div>

        <table class="table table-bordered bg-white" v-if="bookings.length">
            <thead class="table-dark">
                <tr><th>Trek</th><th>Location</th><th>Starts</th><th>Booked on</th><th>Booking</th><th>Trek status</th><th>Payment</th><th></th></tr>
            </thead>
            <tbody>
                <tr v-for="b in bookings" :key="b.id">
                    <td>{{ b.trek_name }}</td>
                    <td>{{ b.location }}</td>
                    <td>{{ b.start_date }}</td>
                    <td>{{ b.booking_date }}</td>
                    <td><span class="badge" :class="statusColor(b.status)">{{ b.status }}</span></td>
                    <td><span class="badge" :class="statusColor(b.trek_status)">{{ b.trek_status }}</span></td>
                    <td><span class="badge" :class="statusColor(b.payment_status)">{{ b.payment_status }}</span></td>
                    <td>
                        <!-- Only a Booked trek that has not started can be cancelled.
                             The server checks the same rules again in cancel_booking(). -->
                        <button v-if="b.status === 'Booked' && b.trek_status !== 'Ongoing' && b.trek_status !== 'Completed'"
                                class="btn btn-sm btn-outline-danger" @click="cancel(b)">Cancel</button>
                    </td>
                </tr>
            </tbody>
        </table>
        <p v-else class="text-muted">You have not booked any trek yet.</p>
    </div>
    `,
    data() {
        return { bookings: [], error: "", message: "" };
    },
    async mounted() {
        await this.load();
    },
    methods: {
        statusColor,   // from status.js, so the template can use it
        // load(): calls GET /api/user/bookings
        async load() {
            try {
                this.bookings = await apiCall("/api/user/bookings");
            } catch (e) {
                this.error = e.message;
            }
        },
        // cancel(): calls PUT /api/user/bookings/<id>/cancel
        async cancel(b) {
            if (!confirm("Cancel your booking for " + b.trek_name + "?")) return;
            this.error = "";
            this.message = "";
            try {
                await apiCall("/api/user/bookings/" + b.id + "/cancel", "PUT");
                this.message = "Booking for " + b.trek_name + " cancelled.";
                await this.load();   // reload so the row shows Cancelled
            } catch (e) {
                this.error = e.message;
            }
        },
    },
};
