// Staff dashboard: a quick look at my work. The full lists are on their own pages:
//   My Treks      (/staff/treks)     every assigned trek + request a new one
//   Trek Bookings (/staff/bookings)  every booking on my treks
// All data comes from one call: GET /api/staff/dashboard

import { apiCall } from "../../api.js";
import { statusColor } from "../../status.js";   // same colours on every page

export default {
    template: `
    <div>
        <h3 class="mb-3">Staff Dashboard</h3>
        <div v-if="error" class="alert alert-danger">{{ error }}</div>

        <!-- count cards -->
        <div class="row g-3 mb-4">
            <div class="col-6 col-md-3" v-for="card in cards" :key="card.label">
                <div class="card text-center shadow-sm">
                    <div class="card-body">
                        <h2 class="mb-0">{{ card.value }}</h2>
                        <small class="text-muted">{{ card.label }}</small>
                    </div>
                </div>
            </div>
        </div>

        <div class="row g-3">
            <!-- Left: Recent Bookings -->
            <div class="col-lg-8">
                <div class="card h-100">
                    <div class="card-body">
                        <div class="d-flex justify-content-between align-items-center mb-3">
                            <h5 class="mb-0">Recent Bookings</h5>
                            <router-link class="small text-success text-decoration-none" to="/staff/bookings">View all</router-link>
                        </div>
                        <table class="table table-borderless table-hover align-middle mb-0" v-if="recentBookings.length">
                            <tbody>
                                <tr v-for="b in recentBookings" :key="b.id">
                                    <td>
                                        <div class="fw-semibold">{{ b.user_name }}</div>
                                        <div class="text-muted small">{{ b.trek_name }}</div>
                                    </td>
                                    <td class="text-muted small">{{ b.booking_date.slice(0, 10) }}</td>
                                    <td class="text-end">
                                        <span class="badge" :class="statusColor(b.payment_status)">{{ b.payment_status }}</span>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                        <p v-else class="text-muted text-center py-4 mb-0">No bookings on your treks yet.</p>
                    </div>
                </div>
            </div>

            <!-- Right: Next treks + Quick Actions, stacked -->
            <div class="col-lg-4 d-flex flex-column gap-3">
                <div class="card">
                    <div class="card-body">
                        <h5 class="mb-3">Next Treks</h5>
                        <ul class="list-group list-group-flush" v-if="nextTreks.length">
                            <li class="list-group-item px-0 d-flex justify-content-between" v-for="t in nextTreks" :key="t.id">
                                <span>{{ t.name }}<br><small class="text-muted">{{ t.start_date }}</small></span>
                                <span class="badge align-self-center" :class="statusColor(t.status)">{{ t.status }}</span>
                            </li>
                        </ul>
                        <p v-else class="text-muted small mb-0">Nothing coming up.</p>
                    </div>
                </div>

                <div class="card">
                    <div class="card-body">
                        <h5 class="mb-3">Quick Actions</h5>
                        <div class="list-group">
                            <router-link to="/staff/treks"
                                class="list-group-item list-group-item-action list-group-item-success d-flex justify-content-between">
                                My Treks <span>&rarr;</span>
                            </router-link>
                            <router-link to="/staff/treks?request=1"
                                class="list-group-item list-group-item-action list-group-item-warning d-flex justify-content-between">
                                Request a New Trek <span>&rarr;</span>
                            </router-link>
                            <router-link to="/staff/bookings"
                                class="list-group-item list-group-item-action list-group-item-primary d-flex justify-content-between">
                                Trek Bookings <span>&rarr;</span>
                            </router-link>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
    `,
    data() {
        return { treks: [], totalParticipants: 0, recentBookings: [], error: "" };
    },
    computed: {
        // the numbers for the 4 cards, counted from the trek list
        cards() {
            const count = (status) => this.treks.filter(t => t.status === status).length;
            return [
                { label: "Assigned Treks", value: this.treks.length },
                { label: "Participants", value: this.totalParticipants },
                { label: "Open Treks", value: count("Open") },
                { label: "Waiting Approval", value: count("Pending") },
            ];
        },
        // the next 3 treks that are not finished (the list is already sorted by start date)
        nextTreks() {
            return this.treks.filter(t => t.status !== "Completed").slice(0, 3);
        },
    },
    methods: {
        statusColor,   // from status.js, so the template can use it
    },
    // mounted(): calls GET /api/staff/dashboard
    async mounted() {
        try {
            const data = await apiCall("/api/staff/dashboard");
            this.treks = data.treks;
            this.totalParticipants = data.total_participants;
            this.recentBookings = data.recent_bookings;
        } catch (e) {
            this.error = e.message;
        }
    },
};
