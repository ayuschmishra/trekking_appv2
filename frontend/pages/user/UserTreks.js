// User > Browse treks: search and filter by difficulty, location and duration, then book.

import { apiCall } from "../../api.js";
import { statusColor } from "../../status.js";   // same colours on every page

export default {
    template: `
    <div>
        <router-link class="btn btn-outline-secondary btn-sm mb-3" to="/user">&larr; Back to dashboard</router-link>
        <h3 class="mb-3">Browse Treks</h3>
        <div v-if="error" class="alert alert-danger">{{ error }}</div>
        <div v-if="message" class="alert alert-success">{{ message }}</div>

        <!-- filters: any box left empty is ignored by the API -->
        <form class="row g-2 mb-4" @submit.prevent="load">
            <div class="col-md-3"><input class="form-control" v-model="filters.q" placeholder="Trek name"></div>
            <div class="col-md-3"><input class="form-control" v-model="filters.location" placeholder="Location"></div>
            <div class="col-md-2">
                <select class="form-select" v-model="filters.difficulty">
                    <option value="">Any difficulty</option>
                    <option>Easy</option><option>Moderate</option><option>Hard</option>
                </select>
            </div>
            <div class="col-md-2"><input type="number" min="1" class="form-control" v-model="filters.max_days" placeholder="Max days"></div>
            <div class="col-md-2"><button class="btn btn-success w-100">Search</button></div>
        </form>

        <div class="row">
            <div class="col-md-4 mb-3" v-for="trek in treks" :key="trek.id">
                <div class="card h-100">
                    <div class="card-body">
                        <h5>{{ trek.name }}</h5>
                        <p class="text-muted mb-1">{{ trek.location }}</p>
                        <p class="mb-1">{{ trek.difficulty }}, {{ trek.duration_days }} days</p>
                        <p class="mb-1">{{ trek.start_date }} to {{ trek.end_date }}</p>
                        <p class="mb-1">Slots left: <b>{{ trek.available_slots }}</b></p>
                        <p class="small">{{ trek.description }}</p>
                        <span class="badge" :class="statusColor(trek.status)">{{ trek.status }}</span>
                    </div>
                    <div class="card-footer">
                        <!-- The button only shows the rules. The server checks them again in book(). -->
                        <button v-if="trek.already_booked" class="btn btn-secondary w-100" disabled>Already booked</button>
                        <button v-else-if="trek.status !== 'Open'" class="btn btn-secondary w-100" disabled>Not open yet</button>
                        <button v-else-if="trek.available_slots <= 0" class="btn btn-secondary w-100" disabled>Full</button>
                        <button v-else class="btn btn-success w-100" @click="book(trek)">Book</button>
                    </div>
                </div>
            </div>
        </div>
        <p v-if="treks.length === 0" class="text-muted">No treks match your search.</p>
    </div>
    `,

    data() {
        return {
            treks: [],
            filters: { q: "", location: "", difficulty: "", max_days: "" },
            error: "",
            message: "",
        };
    },

    mounted() {
        this.load();
    },

    methods: {
        statusColor,   // from status.js, so the template can use it
        // load(): calls GET /api/user/treks?<filters>
        async load() {
            this.error = "";
            try {
                // builds ?q=...&location=...&difficulty=...&max_days=... from the filter boxes
                const params = new URLSearchParams(this.filters).toString();
                this.treks = await apiCall("/api/user/treks?" + params);
            } catch (e) {
                this.error = e.message;
            }
        },

        // book(): calls POST /api/user/treks/<id>/book
        async book(trek) {
            this.error = "";
            this.message = "";
            try {
                await apiCall("/api/user/treks/" + trek.id + "/book", "POST");
                this.message = "Booked " + trek.name + "!";
                await this.load();   // reload so slots and the button update
            } catch (e) {
                this.error = e.message;
            }
        },
    },
};
