
// Top navigation bar. Shows different links for admin, staff and user,
// and only the brand name when nobody is logged in.
// On small screens (phones) the links fold into a menu button. Bootstrap's own
// collapse needs its JS file, so Vue opens/closes it instead: "menuOpen" adds
// Bootstrap's "show" class.

export default {
    template: `
    <nav class="navbar navbar-expand-md navbar-dark bg-primary">
        <div class="container">
            <router-link class="navbar-brand" to="/">TrekApp</router-link>

            <!-- menu button, only visible below the "md" width (phones) -->
            <button v-if="role" class="navbar-toggler" type="button" @click="menuOpen = !menuOpen">
                <span class="navbar-toggler-icon"></span>
            </button>

            <div class="collapse navbar-collapse" :class="{ show: menuOpen }">
            <ul class="navbar-nav me-auto">
                <li class="nav-item" v-for="link in links" :key="link.to">
                    <router-link class="nav-link" :to="link.to">{{ link.label }}</router-link>
                </li>
            </ul>

            <div v-if="role" class="d-flex align-items-center">
                <!-- Profile icon. A plain SVG drawing, so no icon library is needed.
                     For a user or staff member it opens their Profile page; the admin
                     has no profile page, so for the admin it only shows who is logged in. -->
                <router-link v-if="role === 'user' || role === 'staff'" :to="'/' + role + '/profile'" class="text-white me-3" title="My profile">
                    <svg width="30" height="30" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M11 6a3 3 0 1 1-6 0 3 3 0 0 1 6 0"/>
                        <path fill-rule="evenodd" d="M0 8a8 8 0 1 1 16 0A8 8 0 0 1 0 8m8-7a7 7 0 0 0-5.468 11.37C3.242 11.226 4.805 10 8 10s4.757 1.225 5.468 2.37A7 7 0 0 0 8 1"/>
                    </svg>
                </router-link>
                <span v-else class="text-white me-3" :title="'Logged in as ' + role">
                    <svg width="30" height="30" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M11 6a3 3 0 1 1-6 0 3 3 0 0 1 6 0"/>
                        <path fill-rule="evenodd" d="M0 8a8 8 0 1 1 16 0A8 8 0 0 1 0 8m8-7a7 7 0 0 0-5.468 11.37C3.242 11.226 4.805 10 8 10s4.757 1.225 5.468 2.37A7 7 0 0 0 8 1"/>
                    </svg>
                    <small class="ms-1 text-capitalize">{{ role }}</small>
                </span>
                <button class="btn btn-outline-light btn-sm" @click="logout">Logout</button>
            </div>
            </div>
        </div>
    </nav>
    `,

    data() {
        return { menuOpen: false };   // phone menu open or closed
    },

    watch: {
        // close the phone menu after clicking a link (every link changes the page)
        "$route.fullPath"() {
            this.menuOpen = false;
        },
    },

    computed: {
        role() {
            // localStorage is not reactive, so Vue would never notice a login.
            // Reading this.$route here makes Vue re-run this on every page change,
            // and login always changes the page, so the navbar updates right after.
            this.$route.fullPath;
            return localStorage.getItem("role");
        },

        // links: the menu items for the logged-in role (admin / staff / user)
        links() {
            if (this.role === "admin") {
                return [
                    { to: "/admin", label: "Dashboard" },
                    { to: "/admin/treks", label: "Treks" },
                    { to: "/admin/staff", label: "Staff" },
                    { to: "/admin/users", label: "Users" },
                    { to: "/admin/bookings", label: "Bookings" },
                ];
            }

            if (this.role === "staff") {
                return [
                    { to: "/staff", label: "Dashboard" },
                    { to: "/staff/treks", label: "My Treks" },
                    { to: "/staff/bookings", label: "Trek Bookings" },
                ];
            }

            if (this.role === "user") {
                return [
                    { to: "/user", label: "Dashboard" },
                    { to: "/user/treks", label: "Browse Treks" },
                    { to: "/user/bookings", label: "My Bookings" },
                    // Profile is opened from the icon on the right
                ];
            }

            return [];   // logged out: no links
        },
    },

    methods: {
        logout() {
            // Remove the saved authentication token and user role.
            localStorage.removeItem("token");
            localStorage.removeItem("role");

            // Redirect the user to the login page.
            this.$router.push("/login");
        },
    },
};
