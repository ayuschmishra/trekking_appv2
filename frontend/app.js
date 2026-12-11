// Starts Vue and sets up Vue Router: which URL shows which page.
//
// The URLs look like  http://localhost:5000/#/user/treks
// The part after # is handled only by Vue, never sent to Flask. That is why
// refreshing any page still works: Flask always just sends index.html.

import NavBar from "./components/NavBar.js";
import Login from "./pages/Login.js";
import Register from "./pages/Register.js";

import AdminDashboard from "./pages/admin/AdminDashboard.js";
import AdminTreks from "./pages/admin/AdminTreks.js";
import AdminStaff from "./pages/admin/AdminStaff.js";
import AdminUsers from "./pages/admin/AdminUsers.js";
import AdminBookings from "./pages/admin/AdminBookings.js";

import StaffDashboard from "./pages/staff/StaffDashboard.js";
import StaffMyTreks from "./pages/staff/StaffMyTreks.js";
import StaffBookings from "./pages/staff/StaffBookings.js";
import StaffProfile from "./pages/staff/StaffProfile.js";
import StaffTrek from "./pages/staff/StaffTrek.js";
import StaffParticipants from "./pages/staff/StaffParticipants.js";

import UserDashboard from "./pages/user/UserDashboard.js";
import UserTreks from "./pages/user/UserTreks.js";
import UserBookings from "./pages/user/UserBookings.js";
import UserProfile from "./pages/user/UserProfile.js";


// Where each role lands after login. The role name is also the path.
function homeFor(role) {
    return role ? "/" + role : "/login";
}

// meta.role = which role may open this page. Pages without it are open to everyone.
const routes = [
    { path: "/", redirect: () => homeFor(localStorage.getItem("role")) },
    { path: "/login", component: Login },
    { path: "/register", component: Register },

    { path: "/admin", component: AdminDashboard, meta: { role: "admin" } },
    { path: "/admin/treks", component: AdminTreks, meta: { role: "admin" } },
    { path: "/admin/staff", component: AdminStaff, meta: { role: "admin" } },
    { path: "/admin/users", component: AdminUsers, meta: { role: "admin" } },
    { path: "/admin/bookings", component: AdminBookings, meta: { role: "admin" } },

    { path: "/staff", component: StaffDashboard, meta: { role: "staff" } },
    { path: "/staff/treks", component: StaffMyTreks, meta: { role: "staff" } },
    { path: "/staff/bookings", component: StaffBookings, meta: { role: "staff" } },
    { path: "/staff/profile", component: StaffProfile, meta: { role: "staff" } },
    // :id is a URL parameter; the page reads it as this.$route.params.id
    { path: "/staff/treks/:id", component: StaffTrek, meta: { role: "staff" } },
    { path: "/staff/treks/:id/participants", component: StaffParticipants, meta: { role: "staff" } },

    { path: "/user", component: UserDashboard, meta: { role: "user" } },
    { path: "/user/treks", component: UserTreks, meta: { role: "user" } },
    { path: "/user/bookings", component: UserBookings, meta: { role: "user" } },
    { path: "/user/profile", component: UserProfile, meta: { role: "user" } },

    // any unknown URL goes back to the start
    { path: "/:pathMatch(.*)*", redirect: "/" },
];

const router = VueRouter.createRouter({
    history: VueRouter.createWebHashHistory(),   // the "#" URLs described at the top
    routes: routes,
});

// Runs before every page change. Returning a path sends the person there instead.
// This only keeps people away from screens that are not theirs. The real
// protection is on the server: role_required() refuses the API call anyway.
router.beforeEach((to) => {
    const role = localStorage.getItem("role");

    // page belongs to another role (or nobody is logged in)
    if (to.meta.role && to.meta.role !== role) {
        return homeFor(role);
    }
    // already logged in: no need to see login or register again
    if ((to.path === "/login" || to.path === "/register") && role) {
        return homeFor(role);
    }
});

const app = Vue.createApp({
    components: { NavBar },
    // <router-view> is where the current page appears
    template: `
        <NavBar />
        <div class="container py-4">
            <router-view />
        </div>
    `,
});

app.use(router);
app.mount("#app");
