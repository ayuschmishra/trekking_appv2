// One place for every status colour, so the same word has the same colour on every page.
// Pages use it like:  <span class="badge" :class="statusColor(trek.status)">{{ trek.status }}</span>
// "bg-orange" is our own class (Bootstrap has no orange), defined in index.html.

const COLORS = {
    // trek status
    Pending: "bg-orange",          // trek: no staff assigned yet / payment: not paid yet
    Approved: "bg-primary",        // blue: approved, staff has not opened it yet
    Open: "bg-success",            // green: can be booked
    Closed: "bg-danger",           // red: no more bookings
    Ongoing: "bg-info text-dark",  // light blue: trek is happening now
    Completed: "bg-secondary",     // grey: finished (trek or booking)

    // booking status
    Booked: "bg-primary",
    Cancelled: "bg-danger",

    // payment status (Pending is shared with trek status above)
    Paid: "bg-success",
};

// statusColor(): gives the Bootstrap colour class for a status word.
// Unknown words fall back to grey.
export function statusColor(status) {
    return COLORS[status] || "bg-secondary";
}
