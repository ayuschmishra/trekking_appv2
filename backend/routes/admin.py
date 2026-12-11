# Admin API: every route here starts with /api/admin and needs an admin token.
#
#   GET    /api/admin/dashboard                 counts, treks by difficulty, recent bookings
#   GET    /api/admin/treks?q=                  all treks (search by name or ID)
#   POST   /api/admin/treks                     create a trek
#   PUT    /api/admin/treks/<id>                edit a trek
#   DELETE /api/admin/treks/<id>                delete a trek (only if nobody booked it)
#   PUT    /api/admin/treks/<id>/assign         assign a staff member (or unassign)
#   GET    /api/admin/staff?q=                  all staff (search by name or ID)
#   POST   /api/admin/staff                     add a new staff account
#   PUT    /api/admin/staff/<id>                edit a staff member's details
#   GET    /api/admin/users?q=                  all trekkers (search by name or ID)
#   PUT    /api/admin/blacklist/<id>            blacklist a user/staff, or undo it
#   GET    /api/admin/bookings?status=          every booking ever made
#
# Most of the logic is the same as MAD-1's controllers/admin.py. The difference:
# data arrives as JSON (request.get_json()) and every route answers with JSON
# (jsonify) instead of render_template / redirect / flash.

from flask import Blueprint, request, jsonify
from werkzeug.security import generate_password_hash

from extensions import db
from models import User, StaffProfile, Trek, Booking
from helpers import (
    role_required, to_int, parse_date, search_by_name_or_id,
    booked_count, recalc_slots, TREK_DIFFICULTIES,
    trek_to_dict, user_to_dict, booking_to_dict,
    clear_trek_cache,
)

admin_bp = Blueprint("admin", __name__, url_prefix="/api/admin")


# ---------------------------------------------------------------- dashboard

# page: AdminDashboard.js -> count cards, Treks by Difficulty bar, Recent Bookings
@admin_bp.route("/dashboard", methods=["GET"])
@role_required("admin")
def dashboard():
    """Everything the admin dashboard shows, in one reply (same parts as MAD-1's dashboard)."""
    counts = {
        "treks": Trek.query.count(),
        "users": User.query.filter_by(role="user").count(),
        "staff": User.query.filter_by(role="staff").count(),
        "bookings": Booking.query.count(),
    }

    # How many treks there are at each difficulty, and what % of all treks that is.
    # The page draws one Bootstrap progress bar split into these percentages.
    difficulty_counts = {}
    difficulty_pct = {}
    for level in TREK_DIFFICULTIES:
        n = Trek.query.filter_by(difficulty=level).count()
        difficulty_counts[level] = n
        difficulty_pct[level] = round(n / counts["treks"] * 100) if counts["treks"] else 0   # avoid dividing by 0

    # The 6 newest bookings, newest first.
    recent = Booking.query.order_by(Booking.booking_date.desc()).limit(6).all()

    return jsonify({
        "counts": counts,
        "difficulty_counts": difficulty_counts,
        "difficulty_pct": difficulty_pct,
        "recent_bookings": [booking_to_dict(b) for b in recent],
    })


# ---------------------------------------------------------------- treks

# page: AdminTreks.js -> trek table + search box
@admin_bp.route("/treks", methods=["GET"])
@role_required("admin")
def list_treks():
    # ?q= in the URL, for example /api/admin/treks?q=kedar
    q = request.args.get("q", "").strip()
    treks = search_by_name_or_id(Trek.query, Trek, q).order_by(Trek.id).all()
    return jsonify([trek_to_dict(t) for t in treks])


# helper (not a route): checks trek fields. Also used by staff.request_trek()
def read_trek_form(data):
    """Checks the trek fields sent by the admin.

    Used by both create and edit, so the rules live in one place.
    Returns (values, None) when everything is fine,
    or (None, "error message") when something is wrong.
    """
    name = (data.get("name") or "").strip()
    location = (data.get("location") or "").strip()
    difficulty = data.get("difficulty", "Easy")
    start = parse_date(data.get("start_date"))
    end = parse_date(data.get("end_date"))
    total = to_int(data.get("total_slots"))

    if not name or not location:
        return None, "Name and location are required."
    if difficulty not in TREK_DIFFICULTIES:
        return None, "Difficulty must be Easy, Moderate or Hard."
    if start is None or end is None:
        return None, "Give both a start date and an end date (YYYY-MM-DD)."
    if end < start:
        return None, "The end date cannot be before the start date."
    if total <= 0:
        return None, "Total slots must be at least 1."

    values = {
        "name": name,
        "location": location,
        "difficulty": difficulty,
        "duration_days": to_int(data.get("duration_days"), 1),
        "total_slots": total,
        "start_date": start,
        "end_date": end,
        "description": (data.get("description") or "").strip(),
    }
    return values, None


# page: AdminTreks.js "Add trek" button -> new trek starts as Pending
@admin_bp.route("/treks", methods=["POST"])
@role_required("admin")
def create_trek():
    # "or {}" means an empty body gives clear error messages instead of a crash
    values, error = read_trek_form(request.get_json(silent=True) or {})
    if error:
        return jsonify({"message": error}), 400

    trek = Trek(**values)                     # ** fills every field from the dict
    trek.available_slots = trek.total_slots   # nobody has booked yet
    # Trek status life cycle:
    #   Pending   = just created, no staff assigned yet (trekkers can't see it)
    #   Approved  = staff assigned (assign_staff below), trekkers can see it
    #   Open / Closed = set by the staff member, only Open can be booked
    #   Ongoing / Completed = set by the staff member's Start / Complete buttons
    trek.status = "Pending"

    db.session.add(trek)
    db.session.commit()
    clear_trek_cache()   # trek data changed, so the cached trek list is out of date
    return jsonify(trek_to_dict(trek)), 201


# page: AdminTreks.js "Edit" -> "Save changes"
@admin_bp.route("/treks/<int:trek_id>", methods=["PUT"])
@role_required("admin")
def edit_trek(trek_id):
    trek = db.get_or_404(Trek, trek_id)

    values, error = read_trek_form(request.get_json(silent=True) or {})
    if error:
        return jsonify({"message": error}), 400

    # People who already booked keep their seat, so the total cannot go below them.
    booked = booked_count(trek)
    if values["total_slots"] < booked:
        return jsonify({"message": "%s people already booked, so total slots cannot go below %s." % (booked, booked)}), 400

    for field in ["name", "location", "difficulty", "duration_days",
                  "start_date", "end_date", "description"]:
        setattr(trek, field, values[field])    # same as trek.name = values["name"], etc.

    # Sets total_slots and available_slots together (see helpers.recalc_slots).
    recalc_slots(trek, values["total_slots"])

    db.session.commit()
    clear_trek_cache()   # trek data changed, so the cached trek list is out of date
    return jsonify(trek_to_dict(trek))


# page: AdminTreks.js "Delete" (also how admin rejects a staff request)
@admin_bp.route("/treks/<int:trek_id>", methods=["DELETE"])
@role_required("admin")
def delete_trek(trek_id):
    trek = db.get_or_404(Trek, trek_id)

    # Deleting a booked trek would wipe the trekkers' history, so it is refused.
    if trek.bookings:
        return jsonify({"message": "This trek has bookings, so it cannot be deleted. Close it instead."}), 400

    db.session.delete(trek)
    db.session.commit()
    clear_trek_cache()   # trek data changed, so the cached trek list is out of date
    return jsonify({"message": "Trek deleted."})


# page: AdminTreks.js staff dropdown + "Approve" button for staff requests
@admin_bp.route("/treks/<int:trek_id>/assign", methods=["PUT"])
@role_required("admin")
def assign_staff(trek_id):
    trek = db.get_or_404(Trek, trek_id)
    data = request.get_json(silent=True) or {}
    staff_id = to_int(data.get("staff_id"))

    # staff_id 0 (or missing) means "remove the current staff member"
    if staff_id == 0:
        trek.staff_id = None
        # No staff any more, so an Approved trek goes back to Pending.
        if trek.status == "Approved":
            trek.status = "Pending"
        db.session.commit()
        clear_trek_cache()   # trek data changed, so the cached trek list is out of date
        return jsonify(trek_to_dict(trek))

    staff = db.session.get(User, staff_id)
    if staff is None or staff.role != "staff" or staff.is_blacklisted:
        return jsonify({"message": "That staff member cannot be assigned."}), 400

    trek.staff_id = staff.id
    # A Pending trek becomes Approved once it has a staff member.
    if trek.status == "Pending":
        trek.status = "Approved"
    db.session.commit()
    clear_trek_cache()   # trek data changed, so the cached trek list is out of date
    return jsonify(trek_to_dict(trek))


# ---------------------------------------------------------------- staff

# page: AdminStaff.js table (also fills the staff dropdown on AdminTreks.js)
@admin_bp.route("/staff", methods=["GET"])
@role_required("admin")
def list_staff():
    q = request.args.get("q", "").strip()
    query = search_by_name_or_id(User.query.filter_by(role="staff"), User, q)
    return jsonify([user_to_dict(u) for u in query.order_by(User.id).all()])


# page: AdminStaff.js "Add staff" form
@admin_bp.route("/staff", methods=["POST"])
@role_required("admin")
def create_staff():
    """In V2 staff cannot register themselves, so the admin creates the account here."""
    data = request.get_json(silent=True) or {}
    username = (data.get("username") or "").strip()
    password = data.get("password") or ""

    if not username or not password:
        return jsonify({"message": "Username and password are required."}), 400
    if User.query.filter_by(username=username).first():
        return jsonify({"message": "That username is already taken."}), 400

    staff = User(
        username=username,
        password=generate_password_hash(password),   # never store the plain password
        name=(data.get("name") or "").strip(),
        email=(data.get("email") or "").strip(),
        contact=(data.get("contact") or "").strip(),
        role="staff",
    )
    db.session.add(staff)
    db.session.flush()     # flush gives staff an id now, so the profile below can point to it

    profile = StaffProfile(
        user_id=staff.id,
        experience_years=to_int(data.get("experience_years")),
        specialization=(data.get("specialization") or "").strip(),
    )
    db.session.add(profile)
    db.session.commit()

    return jsonify(user_to_dict(staff)), 201


# page: AdminStaff.js "Edit" -> save
@admin_bp.route("/staff/<int:user_id>", methods=["PUT"])
@role_required("admin")
def edit_staff(user_id):
    staff = db.get_or_404(User, user_id)
    if staff.role != "staff":
        return jsonify({"message": "That account is not a staff member."}), 400

    data = request.get_json(silent=True) or {}

    # Only change a field if it was sent, so the form can send just what changed.
    if "name" in data:
        staff.name = data["name"].strip()
    if "email" in data:
        staff.email = data["email"].strip()
    if "contact" in data:
        staff.contact = data["contact"].strip()
    if staff.profile:
        if "experience_years" in data:
            staff.profile.experience_years = to_int(data["experience_years"])
        if "specialization" in data:
            staff.profile.specialization = data["specialization"].strip()

    db.session.commit()
    clear_trek_cache()   # trek data changed, so the cached trek list is out of date
    return jsonify(user_to_dict(staff))


# ---------------------------------------------------------------- users

# page: AdminUsers.js table + search
@admin_bp.route("/users", methods=["GET"])
@role_required("admin")
def list_users():
    q = request.args.get("q", "").strip()
    query = search_by_name_or_id(User.query.filter_by(role="user"), User, q)
    return jsonify([user_to_dict(u) for u in query.order_by(User.id).all()])


# page: AdminUsers.js / AdminStaff.js "Blacklist" / "Unblock" button
@admin_bp.route("/blacklist/<int:user_id>", methods=["PUT"])
@role_required("admin")
def toggle_blacklist(user_id):
    """One switch for both: blacklists the account, or un-blacklists it if already blocked.
    Works for trekkers and staff. role_required already blocks them on their next request.
    """
    person = db.get_or_404(User, user_id)
    if person.role == "admin":
        return jsonify({"message": "The admin account cannot be blacklisted."}), 400

    person.is_blacklisted = not person.is_blacklisted     # True becomes False, False becomes True

    if person.profile:   # only staff have a profile
        person.profile.status = "Blacklisted" if person.is_blacklisted else "Active"

    # A blocked staff member can no longer manage their treks, so free them for someone else.
    if person.role == "staff" and person.is_blacklisted:
        for trek in person.treks:
            trek.staff_id = None
            if trek.status == "Approved":    # no staff any more, back to Pending
                trek.status = "Pending"

    db.session.commit()
    clear_trek_cache()   # trek data changed, so the cached trek list is out of date
    return jsonify(user_to_dict(person))


# ---------------------------------------------------------------- bookings

# page: AdminBookings.js table + status filter
@admin_bp.route("/bookings", methods=["GET"])
@role_required("admin")
def list_bookings():
    """Every booking ever made: the admin's view of all trekking history.
    Optional filter: ?status=Booked / Cancelled / Completed
    """
    status = request.args.get("status", "")
    query = Booking.query
    if status:
        query = query.filter_by(status=status)
    bookings = query.order_by(Booking.booking_date.desc()).all()
    return jsonify([booking_to_dict(b) for b in bookings])
