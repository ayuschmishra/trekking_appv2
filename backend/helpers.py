
# Small shared functions, copied from MAD-1 controllers/helpers.py.
# Imported by routes/admin.py, routes/staff.py, routes/user.py (and seed_data.py).
# Removed for V2: current_user, dashboard_url and check_role, because they used
# the Flask session and redirects. The API uses tokens and JSON instead.

from datetime import datetime
from functools import wraps

from flask import jsonify
from sqlalchemy import or_
from flask_jwt_extended import jwt_required, get_jwt, get_jwt_identity

from models import Booking, User, Trek
from extensions import db, cache


def to_int(value, default=0):
    """Form values always arrive as text. This keeps a bad value from crashing the page."""
    try:
        return int(value)
    except (TypeError, ValueError):
        return default
# used in: admin (trek form, staff experience), staff (total_slots), user (max_days filter)


def parse_date(value):
    """Turns '2026-09-01' from a date input into a real date. None if it is empty or wrong."""
    try:
        return datetime.strptime(value, "%Y-%m-%d").date()
    except (TypeError, ValueError):
        return None
# used in: admin.read_trek_form() for start_date / end_date


def search_by_name_or_id(query, model, q):
    """Search boxes accept either an id number or a piece of the name."""
    if not q:
        return query
    like = "%" + q + "%"
    # name (and username for users) contains the text; ilike = case-insensitive LIKE
    # Users also match on username, because a trekker may not have filled in a name yet.
    if hasattr(model, "username"):
        match = or_(model.name.ilike(like), model.username.ilike(like))
    else:
        match = model.name.ilike(like)
    # a number can be the id OR part of a name (e.g. "1" finds id 1 and "user1")
    if q.isdigit():
        match = or_(model.id == int(q), match)
    return query.filter(match)
# used in: admin list_treks / list_staff / list_users (the ?q= search box)


def booked_count(trek):
    """How many people currently hold a seat on this trek. Cancelled bookings don't count."""
    return Booking.query.filter_by(trek_id=trek.id, status="Booked").count()
# used in: trek_to_dict() below ("booked_count"), recalc_slots(), admin edit/delete trek, staff update_trek


def recalc_slots(trek, new_total):
    """Keeps total_slots and available_slots consistent with existing bookings."""
    booked = booked_count(trek)
    trek.total_slots = new_total
    trek.available_slots = new_total - booked
    return booked
# used in: admin edit_trek, staff update_trek (slots change), seed_data.py


# Trek statuses (reference list; not imported anywhere right now).
# Life cycle: Pending -> Approved -> Open / Closed -> Ongoing -> Completed
# Colours for each one are in frontend/status.js.
TREK_STATUSES = ["Approved", "Open", "Closed", "Pending", "Completed"]

# Same idea for difficulty. Used in: admin.read_trek_form() check + dashboard "Treks by Difficulty".
TREK_DIFFICULTIES = ["Easy", "Moderate", "Hard"]


# Checks whether a user has the required role before accessing an API route.
def role_required(role):

    def decorator(fn):

        @wraps(fn)
        @jwt_required()
        def wrapper(*args, **kwargs):

            # Get the user ID and role stored in the JWT.
            user_id = get_jwt_identity()
            claims = get_jwt()

            # Find the actual user in the database.
            user = db.session.get(User, int(user_id))

            if not user:
                return jsonify({"message": "User not found"}), 403

            # Block users who have been blacklisted.
            if user.is_blacklisted:
                return jsonify({"message": "User is blacklisted"}), 403

            # Check whether the token has the required role.
            if claims.get("role") != role:
                return jsonify({"message": "Access forbidden"}), 403

            return fn(*args, **kwargs)

        return wrapper

    return decorator


# ---------------------------------------------------------------- to_dict helpers
# jsonify() cannot send a database object directly, only dicts, lists, text and
# numbers. These three functions turn one row into a dict. Every API file uses
# them, so a trek always looks the same in every reply.
# Dates become text like "2026-09-01" with .isoformat().

def trek_to_dict(trek):   # used by almost every trek reply (admin, staff, user, cache)
    return {
        "id": trek.id,
        "name": trek.name,
        "location": trek.location,
        "difficulty": trek.difficulty,
        "duration_days": trek.duration_days,
        "total_slots": trek.total_slots,
        "available_slots": trek.available_slots,
        "booked_count": booked_count(trek),
        "status": trek.status,
        "start_date": trek.start_date.isoformat() if trek.start_date else None,
        "end_date": trek.end_date.isoformat() if trek.end_date else None,
        "description": trek.description,
        "staff_id": trek.staff_id,
        "staff_name": trek.staff.name if trek.staff else None,   # trek.staff comes from the backref in models.py
    }


def user_to_dict(user):   # used in: admin staff/users lists, user + staff profile
    data = {
        "id": user.id,
        "username": user.username,
        "name": user.name,
        "email": user.email,
        "contact": user.contact,
        "role": user.role,
        "is_blacklisted": user.is_blacklisted,
    }
    # staff also get their profile details and the treks assigned to them
    if user.role == "staff" and user.profile:
        data["experience_years"] = user.profile.experience_years
        data["specialization"] = user.profile.specialization
        data["status"] = user.profile.status
        data["assigned_treks"] = [t.name for t in user.treks]
    return data


def booking_to_dict(booking):   # used in: all booking lists (admin, staff, user)
    return {
        "id": booking.id,
        "user_id": booking.user_id,
        "user_name": booking.user.name or booking.user.username,
        "trek_id": booking.trek_id,
        "trek_name": booking.trek.name,
        "location": booking.trek.location,
        "start_date": booking.trek.start_date.isoformat() if booking.trek.start_date else None,
        "booking_date": booking.booking_date.strftime("%Y-%m-%d %H:%M"),
        "status": booking.status,
        "payment_status": booking.payment_status,
    }


# ---------------------------------------------------------------- Redis cache (Phase 8)
# The trek list that trekkers browse is read far more often than it changes,
# so it is kept in Redis for a while instead of asking SQLite every time.
#
#   1st call : runs the query, stores the result in Redis under "visible_treks"
#   next calls (for 5 minutes): returns the stored copy without touching the database
#   any change to a trek: clear_trek_cache() deletes the copy, so the next call is fresh
#
# Check it in WSL with:  redis-cli KEYS *      (the key name has "visible_treks" in it)

TREK_CACHE_KEY = "visible_treks"

# Trekkers only ever see treks in these statuses.
# "Approved" = created by admin, "Open" = staff opened it for booking.
VISIBLE_STATUSES = ["Approved", "Open"]


@cache.cached(timeout=300, key_prefix=TREK_CACHE_KEY)   # 300 seconds = 5 minutes
def get_visible_treks():
    """Every Approved / Open trek as a list of dicts (dicts can be stored in Redis, rows can't)."""
    treks = Trek.query.filter(Trek.status.in_(VISIBLE_STATUSES)).order_by(Trek.start_date).all()
    return [trek_to_dict(t) for t in treks]
# used in: routes/user.py list_treks (Browse Treks page)


def clear_trek_cache():
    """Call after any change to a trek (create, edit, delete, book, open/close, start...)."""
    cache.delete(TREK_CACHE_KEY)
# used in: admin (create/edit/delete/assign/staff/blacklist), staff (update/start/complete),
#          user (book/cancel), seed_data.py
