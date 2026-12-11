// Staff > Participants of one trek: who booked, and mark each as Paid / Pending.

import { apiCall } from "../../api.js";
import { statusColor } from "../../status.js";   // same colours on every page

export default {
    template: `
    <div>
        <router-link class="btn btn-outline-secondary btn-sm mb-3" to="/staff/treks">&larr; Back to my treks</router-link>
        <h3 v-if="trek">Participants: {{ trek.name }}</h3>
        <div v-if="error" class="alert alert-danger">{{ error }}</div>

        <table class="table table-bordered bg-white" v-if="participants.length">
            <thead class="table-dark">
                <tr><th>Booking</th><th>Trekker</th><th>Booked on</th><th>Status</th><th>Payment</th><th>Action</th></tr>
            </thead>
            <tbody>
                <tr v-for="b in participants" :key="b.id">
                    <td>{{ b.id }}</td>
                    <td>{{ b.user_name }}</td>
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
        <p v-else-if="trek" class="text-muted">Nobody has booked this trek yet.</p>
    </div>
    `,

    data() {
        return { trek: null, participants: [], error: "" };
    },

    mounted() {
        this.load();
    },

    methods: {
        statusColor,   // from status.js, so the template can use it
        // load(): calls GET /api/staff/treks/<id>/participants
        async load() {
            try {
                // the reply has both the trek and its list of bookings
                const data = await apiCall("/api/staff/treks/" + this.$route.params.id + "/participants");
                this.trek = data.trek;
                this.participants = data.participants;
            } catch (e) {
                this.error = e.message;
            }
        },

        // togglePayment(): calls PUT /api/staff/bookings/<id>/payment
        async togglePayment(b) {
            this.error = "";
            try {
                await apiCall("/api/staff/bookings/" + b.id + "/payment", "PUT");
                await this.load();
            } catch (e) {
                this.error = e.message;
            }
        },
    },
};
