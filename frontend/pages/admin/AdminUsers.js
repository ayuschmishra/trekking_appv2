// Admin > Users: every trekker, with search and blacklist / un-blacklist.

import { apiCall } from "../../api.js";

export default {
    template: `
    <div>
        <router-link class="btn btn-outline-secondary btn-sm mb-3" to="/admin">&larr; Back to dashboard</router-link>
        <h3 class="mb-3">Users</h3>
        <div v-if="error" class="alert alert-danger">{{ error }}</div>

        <form class="d-flex mb-3" @submit.prevent="load">
            <input class="form-control me-2" v-model="search" placeholder="Search by name, username or id">
            <button class="btn btn-outline-success">Search</button>
        </form>

        <table class="table table-bordered bg-white">
            <thead class="table-dark">
                <tr><th>ID</th><th>Username</th><th>Name</th><th>Email</th><th>Contact</th><th>Status</th><th></th></tr>
            </thead>
            <tbody>
                <tr v-for="u in users" :key="u.id">
                    <td>{{ u.id }}</td>
                    <td>{{ u.username }}</td>
                    <td>{{ u.name || "-" }}</td>
                    <td>{{ u.email || "-" }}</td>
                    <td>{{ u.contact || "-" }}</td>
                    <td>
                        <span class="badge" :class="u.is_blacklisted ? 'bg-danger' : 'bg-success'">
                            {{ u.is_blacklisted ? "Blacklisted" : "Active" }}
                        </span>
                    </td>
                    <td>
                        <button class="btn btn-sm" :class="u.is_blacklisted ? 'btn-outline-success' : 'btn-outline-danger'" @click="toggleBlacklist(u)">
                            {{ u.is_blacklisted ? "Unblock" : "Blacklist" }}
                        </button>
                    </td>
                </tr>
            </tbody>
        </table>
        <p v-if="users.length === 0" class="text-muted">No users found.</p>
    </div>
    `,

    data() {
        return { users: [], search: "", error: "" };
    },

    mounted() {
        this.load();
    },

    methods: {
        // load(): calls GET /api/admin/users?q=<search>
        async load() {
            try {
                this.users = await apiCall("/api/admin/users?q=" + encodeURIComponent(this.search));
            } catch (e) {
                this.error = e.message;
            }
        },

        // toggleBlacklist(): calls PUT /api/admin/blacklist/<id>
        async toggleBlacklist(u) {
            this.error = "";
            try {
                await apiCall("/api/admin/blacklist/" + u.id, "PUT");
                await this.load();
            } catch (e) {
                this.error = e.message;
            }
        },
    },
};
