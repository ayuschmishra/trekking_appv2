// Admin dashboard: the same parts as the MAD-1 dashboard.
//   - 4 count cards (treks, users, staff, bookings)
//   - Recent Bookings (6 newest)
//   - Treks by Difficulty (one Bootstrap progress bar, no chart library)
//   - Quick Actions
// All data comes from one call: GET /api/admin/dashboard

import { apiCall } from "../../api.js";
import { statusColor } from "../../status.js";   // same colours on every page

export default {
    template: `
    <div>
        <h3 class="mb-3">Admin Dashboard</h3>
        <div v-if="error" class="alert alert-danger">{{ error }}</div>

        <div v-if="data">
            <!-- count cards. We loop over our own list because Flask sorts JSON keys A-Z. -->
            <div class="row g-3 mb-4">
                <div class="col-6 col-md-3" v-for="key in ['treks', 'users', 'staff', 'bookings']" :key="key">
                    <div class="card text-center shadow-sm">
                        <div class="card-body">
                            <h2 class="mb-0">{{ data.counts[key] }}</h2>
                            <small class="text-muted text-capitalize">{{ key }}</small>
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
                                <router-link class="small text-success text-decoration-none" to="/admin/bookings">View all</router-link>
                            </div>

                            <table class="table table-borderless table-hover align-middle mb-0" v-if="data.recent_bookings.length">
                                <tbody>
                                    <tr v-for="b in data.recent_bookings" :key="b.id">
                                        <td>
                                            <div class="fw-semibold">{{ b.user_name }}</div>
                                            <div class="text-muted small">{{ b.trek_name }}</div>
                                        </td>
                                        <td class="text-muted small">{{ b.booking_date.slice(0, 10) }}</td>
                                        <td class="text-end">
                                            <span class="badge" :class="statusColor(b.status)">{{ b.status }}</span>
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                            <p v-else class="text-muted text-center py-4 mb-0">No bookings yet.</p>
                        </div>
                    </div>
                </div>

                <!-- Right: Difficulty breakdown + Quick Actions, stacked -->
                <div class="col-lg-4 d-flex flex-column gap-3">
                    <div class="card">
                        <div class="card-body">
                            <h5 class="mb-3">Treks by Difficulty</h5>

                            <!-- one progress bar split into 3 coloured parts by percentage -->
                            <div class="progress mb-3" style="height: 30px;">
                                <div class="progress-bar bg-success" :style="{ width: data.difficulty_pct.Easy + '%' }"></div>
                                <div class="progress-bar bg-warning" :style="{ width: data.difficulty_pct.Moderate + '%' }"></div>
                                <div class="progress-bar bg-danger" :style="{ width: data.difficulty_pct.Hard + '%' }"></div>
                            </div>

                            <ul class="list-unstyled small mb-0">
                                <li class="d-flex justify-content-between mb-1" v-for="level in levels" :key="level.name">
                                    <span><span class="badge me-1" :class="level.color">&nbsp;</span> {{ level.name }}</span>
                                    <span class="fw-semibold">{{ data.difficulty_counts[level.name] }}</span>
                                </li>
                            </ul>
                        </div>
                    </div>

                    <div class="card">
                        <div class="card-body">
                            <h5 class="mb-3">Quick Actions</h5>
                            <div class="list-group">
                                <router-link to="/admin/treks"
                                    class="list-group-item list-group-item-action list-group-item-success d-flex justify-content-between">
                                    Add New Trek <span>&rarr;</span>
                                </router-link>
                                <router-link to="/admin/staff"
                                    class="list-group-item list-group-item-action list-group-item-warning d-flex justify-content-between">
                                    Add New Staff <span>&rarr;</span>
                                </router-link>
                                <router-link to="/admin/users"
                                    class="list-group-item list-group-item-action list-group-item-info d-flex justify-content-between">
                                    Manage Users <span>&rarr;</span>
                                </router-link>
                                <router-link to="/admin/bookings"
                                    class="list-group-item list-group-item-action list-group-item-primary d-flex justify-content-between">
                                    View All Bookings <span>&rarr;</span>
                                </router-link>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
    `,
    data() {
        return {
            data: null,
            error: "",
            // the 3 difficulties with the same colours as the progress bar
            levels: [
                { name: "Easy", color: "bg-success" },
                { name: "Moderate", color: "bg-warning" },
                { name: "Hard", color: "bg-danger" },
            ],
        };
    },
    methods: {
        statusColor,   // from status.js, so the template can use it
    },
    // mounted() runs once, as soon as the page is on screen. Good place to load data.
    // calls GET /api/admin/dashboard -> counts, difficulty_pct, recent_bookings
    async mounted() {
        try {
            this.data = await apiCall("/api/admin/dashboard");
        } catch (e) {
            this.error = e.message;
        }
    },
};
