from datetime import datetime

from flask import session, redirect, url_for, flash

from models import db, User, Booking


def to_int(value, default=0):
    """Form values always arrive as text. This keeps a bad value from crashing the page."""
    try:
        return int(value)
    except (TypeError, ValueError):
        return default


def parse_date(value):
    """Turns '2026-09-01' from a date input into a real date. None if it is empty or wrong."""
    try:
        return datetime.strptime(value, "%Y-%m-%d").date()
    except (TypeError, ValueError):
        return None


def search_by_name_or_id(query, model, q):
    """Search boxes accept either an id number or a piece of the name."""
    if not q:
        return query
    if q.isdigit():
        return query.filter(model.id == int(q))
    return query.filter(model.name.ilike("%" + q + "%"))


def current_user():
    """The logged in user, or None if nobody is logged in."""
    if "user_id" not in session:
        return None
    return db.session.get(User, session["user_id"])


def dashboard_url(role):
    """Where a person should land after logging in."""
    if role == "admin":
        return url_for("admin.dashboard")
    if role == "staff":
        return url_for("staff.dashboard")
    return url_for("user.dashboard")


def booked_count(trek):
    """How many people currently hold a seat on this trek. Cancelled bookings don't count."""
    return Booking.query.filter_by(trek_id=trek.id, status="Booked").count()


def recalc_slots(trek, new_total):
    """Sets total_slots and available_slots together, so they can never
    disagree with the bookings that already exist. Used by both the admin
    edit-trek form and the staff manage-trek form, instead of each one
    working out "total minus booked" on its own.
    """
    booked = booked_count(trek)
    trek.total_slots = new_total
    trek.available_slots = new_total - booked
    return booked


# The only six statuses a trek can ever be in. Kept as one flat list (not a
# rulebook of "what can follow what") so the status dropdown in
# staff/trek_manage.html always offers the exact same six choices, no matter
# what the trek's current status is - one consistent set, everywhere.
TREK_STATUSES = ["Approved", "Open", "Closed", "Ongoing", "Cancelled", "Completed"]

# Same idea for difficulty. One list used to fill the dropdown in
# admin/trek_form.html AND to check incoming form data against in admin.py -
# so a trek can never end up with a difficulty that isn't one of these three,
# no matter how the request was made.
TREK_DIFFICULTIES = ["Easy", "Moderate", "Hard"]


# Call this as the first line of any route that needs a specific role
# logged in, for example:
#
#     @admin_bp.route("/dashboard")
#     def dashboard():
#         blocked = check_role("admin")
#         if blocked:
#             return blocked
#         ...
#
# It checks four things in order: logged in, not blacklisted, staff has
# been approved, and the role matches. If everything is fine it returns
# None, so "if blocked" is False and the route just carries on. If
# something is wrong it returns a redirect, which the route sends
# straight back to the browser.
def check_role(role):
    user = current_user()

    if user is None:
        flash("Please log in first.", "warning")
        return redirect(url_for("auth.login"))

    # This runs on every request, so if the admin blacklists somebody who
    # is already logged in, they get thrown out on their next click.
    if user.is_blacklisted:
        session.clear()
        flash("Your account has been blocked by the admin.", "danger")
        return redirect(url_for("auth.login"))

    if user.role == "staff" and not user.is_approved:
        return redirect(url_for("auth.pending"))

    if user.role != role:
        flash("You are not allowed to open that page.", "danger")
        return redirect(dashboard_url(user.role))

    return None
