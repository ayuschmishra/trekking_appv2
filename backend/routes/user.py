# User (trekker) API: every route here starts with /api/user and needs a user token.
#
#   GET /api/user/dashboard            counts + open treks + my upcoming booked treks
#   GET /api/user/treks                approved/open treks, with optional filters:
#                                        ?q=name  &difficulty=Easy  &location=...  &max_days=5
#   POST /api/user/treks/<id>/book     book a trek (only if Open, slots left, not already booked)
#   GET /api/user/bookings             my booking history (past and current)
#   PUT /api/user/bookings/<id>/cancel cancel one of my bookings (before the trek starts)
#   GET /api/user/profile              my details
#   PUT /api/user/profile              change my name, email and contact
#
# Booking rules copied from MAD-1's controllers/user.py book() route.

from flask import Blueprint, request, jsonify
from flask_jwt_extended import get_jwt_identity

from extensions import db
from models import Trek, Booking, User
from helpers import role_required, to_int, trek_to_dict, booking_to_dict, user_to_dict
from helpers import get_visible_treks, clear_trek_cache
user_bp = Blueprint("user", __name__, url_prefix="/api/user")

# helper: id of the logged-in user (from the JWT token)
def my_id():
    """The logged-in user's id. The token stores it as text, so turn it into a number."""
    return int(get_jwt_identity())


# ---------------------------------------------------------------- dashboard

# page: UserDashboard.js -> open treks + my upcoming treks
@user_bp.route("/dashboard", methods=["GET"])
@role_required("user")
def dashboard():
    my_bookings = Booking.query.filter_by(user_id=my_id()).all()
    booked = [b for b in my_bookings if b.status == "Booked"]

    # Treks open for booking right now. Taken from the Redis-cached list
    # (get_visible_treks), which holds Approved + Open treks; keep only Open.
    open_treks = [t for t in get_visible_treks() if t["status"] == "Open"]

    return jsonify({
        "available_treks": len(open_treks),
        "open_treks": open_treks[:5],     # the dashboard shows the next 5; Browse Treks shows all
        "booked_treks": len(booked),
        "completed_treks": len([b for b in my_bookings if b.status == "Completed"]),
        # each item also carries the trek's current status, e.g. Open / Ongoing
        "my_treks": [dict(booking_to_dict(b), trek_status=b.trek.status) for b in booked],
    })


# ---------------------------------------------------------------- browse + filter

# page: UserTreks.js (Browse Treks) -> uses the Redis cache (helpers.get_visible_treks)
@user_bp.route("/treks", methods=["GET"])
@role_required("user")
def list_treks():
    # Comes from the Redis cache when possible (see get_visible_treks in helpers.py).
    # It is the same list for every user, so one cached copy serves everyone.
    all_treks = get_visible_treks()

    # Every filter is optional. An empty value means "don't filter on this".
    q = request.args.get("q", "").strip().lower()
    difficulty = request.args.get("difficulty", "").strip()
    location = request.args.get("location", "").strip().lower()
    max_days = to_int(request.args.get("max_days"))      # 0 when missing or not a number

    # The filters run on the cached list in Python, so the database is not touched.
    # Lower-casing both sides makes "uttar" match "Uttarakhand".
    treks = []
    for t in all_treks:
        if q and q not in t["name"].lower():
            continue
        if difficulty and t["difficulty"] != difficulty:
            continue
        if location and location not in t["location"].lower():
            continue
        if max_days and (t["duration_days"] or 0) > max_days:
            continue
        treks.append(dict(t))   # a copy, so adding already_booked below doesn't change the cached one

    # Which treks this user already booked, so the page can hide the Book button.
    # This is per user, so it is NOT cached. It is also only for display:
    # the real check is in book() below.
    booked_ids = [b.trek_id for b in Booking.query.filter_by(user_id=my_id(), status="Booked")]
    for t in treks:
        t["already_booked"] = t["id"] in booked_ids

    return jsonify(treks)


# ---------------------------------------------------------------- book

# page: UserTreks.js "Book" button -> rules: Open only, slots left, no duplicate
@user_bp.route("/treks/<int:trek_id>/book", methods=["POST"])
@role_required("user")
def book(trek_id):
    trek = db.get_or_404(Trek, trek_id)

    # The three booking rules. They are checked here on the server, so they
    # hold even if someone skips the Vue page and calls the API directly.
    if trek.status != "Open":
        return jsonify({"message": "This trek is not open for booking"}), 400
    if trek.available_slots <= 0:
        return jsonify({"message": "No slots left on this trek"}), 400

    existing = Booking.query.filter_by(user_id=my_id(), trek_id=trek.id, status="Booked").first()
    if existing:
        return jsonify({"message": "You have already booked this trek"}), 400

    booking = Booking(user_id=my_id(), trek_id=trek.id)   # status "Booked", payment "Pending" by default
    trek.available_slots -= 1
    db.session.add(booking)
    db.session.commit()
    clear_trek_cache()   # available_slots changed, so the cached trek list is out of date

    return jsonify(booking_to_dict(booking)), 201


# ---------------------------------------------------------------- history

# page: UserBookings.js (My Bookings) -> full trekking history
@user_bp.route("/bookings", methods=["GET"])
@role_required("user")
def my_bookings():
    # newest first, so the latest booking is at the top of the history
    bookings = Booking.query.filter_by(user_id=my_id()).order_by(Booking.booking_date.desc()).all()
    return jsonify([dict(booking_to_dict(b), trek_status=b.trek.status) for b in bookings])


# page: UserBookings.js "Cancel" button -> frees the seat again
@user_bp.route("/bookings/<int:booking_id>/cancel", methods=["PUT"])
@role_required("user")
def cancel_booking(booking_id):
    booking = db.get_or_404(Booking, booking_id)

    # A user may only cancel their own booking.
    if booking.user_id != my_id():
        return jsonify({"message": "This is not your booking"}), 403
    if booking.status != "Booked":
        return jsonify({"message": "Only a Booked booking can be cancelled"}), 400
    # Once the trek has started or finished it is too late to cancel.
    if booking.trek.status in ("Ongoing", "Completed"):
        return jsonify({"message": "This trek has already started, so it cannot be cancelled"}), 400

    # The booking row is kept (status Cancelled), so it stays in the trekking history.
    booking.status = "Cancelled"
    booking.trek.available_slots += 1    # the seat is free again
    db.session.commit()
    clear_trek_cache()   # available_slots changed, so the cached trek list is out of date

    return jsonify(booking_to_dict(booking))


# ---------------------------------------------------------------- profile

# page: UserProfile.js (opened from the navbar profile icon)
@user_bp.route("/profile", methods=["GET"])
@role_required("user")
def get_profile():
    user = db.session.get(User, my_id())
    return jsonify(user_to_dict(user))


# page: UserProfile.js "Save"
@user_bp.route("/profile", methods=["PUT"])
@role_required("user")
def update_profile():
    user = db.session.get(User, my_id())
    data = request.get_json() or {}

    # Only these three fields can change. Username, role and password stay as they are.
    # A field missing from the request keeps its old value.
    user.name = (data.get("name", user.name) or "").strip()
    user.email = (data.get("email", user.email) or "").strip()
    user.contact = (data.get("contact", user.contact) or "").strip()

    db.session.commit()
    return jsonify(user_to_dict(user))



# ---------------------------------------------------------------- CSV export

# page: UserDashboard.js "Export CSV" button -> Celery job jobs/tasks.py export_csv
@user_bp.route("/export", methods=["POST"])
@role_required("user")
def request_export():

    # Find the currently logged-in user.
    user = db.session.get(User, my_id())

    # Check whether the user has an email address.
    if not user.email:
        return jsonify({
            "message": "Please add your email in Profile to receive the export."
        }), 400

    # Import and start the background task.
    from jobs.tasks import export_csv
    export_csv.delay(user.id)

    return jsonify({
        "message": "Export started. You will receive an email when it is ready."
    }), 202

