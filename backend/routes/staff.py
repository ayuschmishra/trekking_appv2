# Staff API: every route here starts with /api/staff and needs a staff token.
# A staff member can only touch treks the admin assigned to them (see get_my_trek).
#
#   GET  /api/staff/dashboard                    my treks, how many booked each, 6 newest bookings
#   POST /api/staff/treks                        request a new trek (admin must approve it)
#   GET  /api/staff/bookings                     every booking on my treks
#   PUT /api/staff/treks/<id>                    update total slots and/or status (Open / Closed)
#   PUT /api/staff/treks/<id>/start              mark the trek as started (status "Ongoing")
#   PUT /api/staff/treks/<id>/complete           mark the trek as completed
#   GET /api/staff/treks/<id>/participants       everyone who booked this trek
#   PUT /api/staff/bookings/<id>/payment         switch a booking between Paid and Pending
#   GET /api/staff/profile                       my own details
#   PUT /api/staff/profile                       change my name, email and contact
#
# Logic copied from MAD-1's controllers/staff.py, changed to JSON in and JSON out.

from flask import Blueprint, request, jsonify, abort
from flask_jwt_extended import get_jwt_identity

from extensions import db
from models import User, Trek, Booking
from routes.admin import read_trek_form   # same field checks as the admin's trek form
from helpers import role_required, to_int, booked_count, recalc_slots, trek_to_dict, booking_to_dict, user_to_dict
from helpers import clear_trek_cache

staff_bp = Blueprint("staff", __name__, url_prefix="/api/staff")

# The only statuses a staff member may pick by hand. Starting and completing
# have their own routes below because they do extra work.
STAFF_STATUS_CHOICES = ["Open", "Closed"]


# helper: id of the logged-in staff member (from the JWT token)
def my_id():
    """The logged-in staff member's id. The token stores it as text, so turn it into a number."""
    return int(get_jwt_identity())


# helper: ownership check -> "only assigned staff can manage a trek" (statement rule)
def get_my_trek(trek_id):
    """Load a trek, but only if it is assigned to the logged-in staff member.

    Every route that touches one trek goes through here. That is what stops one
    guide from changing another guide's trek by putting its id in the URL.
    abort(404) = no such trek, abort(403) = it exists but is not yours.
    """
    trek = db.get_or_404(Trek, trek_id)
    if trek.staff_id != my_id():
        abort(403)
    return trek


# ---------------------------------------------------------------- dashboard

# pages: StaffDashboard.js (cards, Recent Bookings, Next Treks) and StaffMyTreks.js (table)
@staff_bp.route("/dashboard", methods=["GET"])
@role_required("staff")
def dashboard():
    # the filter is the whole point: staff only ever see their own treks
    my_treks = Trek.query.filter_by(staff_id=my_id()).order_by(Trek.start_date).all()

    # trek_to_dict already includes "booked_count" (people registered per trek)
    treks = [trek_to_dict(t) for t in my_treks]
    total_participants = sum(t["booked_count"] for t in treks)

    # the 6 newest bookings on any of my treks, for the "Recent Bookings" box
    recent = (Booking.query.join(Trek)
              .filter(Trek.staff_id == my_id())
              .order_by(Booking.booking_date.desc())
              .limit(6).all())

    return jsonify({
        "treks": treks,
        "total_participants": total_participants,
        "recent_bookings": [booking_to_dict(b) for b in recent],
    })


# ---------------------------------------------------------------- request a new trek

# page: StaffMyTreks.js "+ Request a New Trek" form -> admin approves on AdminTreks.js
@staff_bp.route("/treks", methods=["POST"])
@role_required("staff")
def request_trek():
    """A staff member suggests a new trek that they would lead.

    It is saved as "Pending" with this staff member already set, so trekkers
    cannot see it yet. The admin approves it on the Treks page (status becomes
    "Approved"), or deletes it to say no.
    """
    values, error = read_trek_form(request.get_json(silent=True) or {})
    if error:
        return jsonify({"message": error}), 400

    trek = Trek(**values)
    trek.available_slots = trek.total_slots
    trek.status = "Pending"
    trek.staff_id = my_id()
    db.session.add(trek)
    db.session.commit()
    return jsonify(trek_to_dict(trek)), 201


# ---------------------------------------------------------------- all bookings on my treks

# page: StaffBookings.js (Trek Bookings) table + filters
@staff_bp.route("/bookings", methods=["GET"])
@role_required("staff")
def my_bookings():
    # join(Trek) lets us filter bookings by a column of their trek
    bookings = (Booking.query.join(Trek)
                .filter(Trek.staff_id == my_id())
                .order_by(Booking.booking_date.desc())
                .all())
    return jsonify([booking_to_dict(b) for b in bookings])


# ---------------------------------------------------------------- update slots / status

# page: StaffTrek.js (Manage) -> change slots / Open / Closed
@staff_bp.route("/treks/<int:trek_id>", methods=["PUT"])
@role_required("staff")
def update_trek(trek_id):
    trek = get_my_trek(trek_id)
    data = request.get_json(silent=True) or {}

    # A requested trek waits for the admin first.
    if trek.status == "Pending":
        return jsonify({"message": "This trek is waiting for admin approval."}), 400

    # A trek that already started or finished is locked.
    if trek.status in ("Ongoing", "Completed"):
        return jsonify({"message": "This trek is %s and can no longer be changed." % trek.status}), 400

    # Slots: only if sent. People who already booked keep their seat.
    if "total_slots" in data:
        total = to_int(data["total_slots"], -1)
        booked = booked_count(trek)
        if total < booked or total <= 0:
            return jsonify({"message": "Total slots must be at least %s (people already booked)." % max(booked, 1)}), 400
        recalc_slots(trek, total)   # sets total_slots and available_slots together

    # Status: only if sent, and only Open or Closed.
    if "status" in data:
        if data["status"] not in STAFF_STATUS_CHOICES:
            return jsonify({"message": "Status must be Open or Closed."}), 400
        trek.status = data["status"]

    db.session.commit()
    clear_trek_cache()   # trek data changed, so the cached trek list is out of date
    return jsonify(trek_to_dict(trek))


# page: StaffTrek.js "Start trek" button -> status Ongoing
@staff_bp.route("/treks/<int:trek_id>/start", methods=["PUT"])
@role_required("staff")
def start_trek(trek_id):
    trek = get_my_trek(trek_id)
    if trek.status not in ("Open", "Closed"):
        return jsonify({"message": "Only an Open or Closed trek can be started."}), 400

    trek.status = "Ongoing"   # nobody can book an Ongoing trek, because booking needs "Open"
    db.session.commit()
    clear_trek_cache()   # trek data changed, so the cached trek list is out of date
    return jsonify(trek_to_dict(trek))


# page: StaffTrek.js "Complete trek" button -> trek + bookings Completed
@staff_bp.route("/treks/<int:trek_id>/complete", methods=["PUT"])
@role_required("staff")
def complete_trek(trek_id):
    trek = get_my_trek(trek_id)
    if trek.status == "Completed":
        return jsonify({"message": "This trek is already completed."}), 400
    if trek.status == "Pending":
        return jsonify({"message": "This trek is waiting for admin approval."}), 400

    trek.status = "Completed"

    # Everyone still "Booked" has now done the trek. This is what turns a
    # booking into trekking history for the user and the monthly report.
    for booking in trek.bookings:
        if booking.status == "Booked":
            booking.status = "Completed"

    db.session.commit()
    clear_trek_cache()   # trek data changed, so the cached trek list is out of date
    return jsonify(trek_to_dict(trek))


# ---------------------------------------------------------------- participants

# page: StaffParticipants.js (people who booked one trek)
@staff_bp.route("/treks/<int:trek_id>/participants", methods=["GET"])
@role_required("staff")
def participants(trek_id):
    trek = get_my_trek(trek_id)
    bookings = Booking.query.filter_by(trek_id=trek.id).order_by(Booking.booking_date).all()
    return jsonify({
        "trek": trek_to_dict(trek),
        "participants": [booking_to_dict(b) for b in bookings],
    })


# pages: StaffParticipants.js and StaffBookings.js -> the Paid / Pending button
@staff_bp.route("/bookings/<int:booking_id>/payment", methods=["PUT"])
@role_required("staff")
def toggle_payment(booking_id):
    """Managing participants: mark a trekker as Paid, or back to Pending."""
    booking = db.get_or_404(Booking, booking_id)
    get_my_trek(booking.trek_id)   # same ownership check, through the booking's trek

    booking.payment_status = "Pending" if booking.payment_status == "Paid" else "Paid"
    db.session.commit()
    return jsonify(booking_to_dict(booking))


# ---------------------------------------------------------------- my profile
# Same as the user's profile page. Experience and specialization are only shown,
# because the admin sets them when creating the staff account.

# page: StaffProfile.js (opened from the navbar profile icon)
@staff_bp.route("/profile", methods=["GET"])
@role_required("staff")
def get_profile():
    staff = db.session.get(User, my_id())
    return jsonify(user_to_dict(staff))   # includes experience, specialization, assigned treks


# page: StaffProfile.js "Save"
@staff_bp.route("/profile", methods=["PUT"])
@role_required("staff")
def update_profile():
    staff = db.session.get(User, my_id())
    data = request.get_json(silent=True) or {}

    # A field missing from the request keeps its old value.
    staff.name = (data.get("name", staff.name) or "").strip()
    staff.email = (data.get("email", staff.email) or "").strip()
    staff.contact = (data.get("contact", staff.contact) or "").strip()

    db.session.commit()
    return jsonify(user_to_dict(staff))
