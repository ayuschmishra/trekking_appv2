"""Adding dummy staff, users, treks and bookings so the app has something to show.

Run it after init_db.py:
    python seed_data.py

Every password is the username + "123"  (hritik -> hritik123).
Running it again is safe: anything that already exists is skipped.
"""

from datetime import date, datetime, timedelta
from werkzeug.security import generate_password_hash

from app import app
from models import db, User, StaffProfile, Trek, Booking
from helpers import clear_trek_cache, recalc_slots

today = date.today()

# (username, full name, years of experience, specialization)
STAFF = [
    ("hritik", "Hritik Sharma", 6, "High altitude"),
    ("priya", "Priya Nair", 4, "Forest trails"),
    ("arjun", "Arjun Mehta", 8, "Snow treks"),
]

# (username, full name, contact)
USERS = [
    ("karan", "Karan Verma", "9876500001"),
    ("sneha", "Sneha Iyer", "9876500002"),
    ("vikram", "Vikram Singh", "9876500003"),
    ("ananya", "Ananya Gupta", "9876500004"),
    ("rohan", "Rohan Das", "9876500005"),
]

# Dates are counted from today, so the data stays useful whenever you run it.
# (name, location, difficulty, days, slots, status, starts in N days, staff username)
TREKS = [
    ("Triund Trek", "Himachal Pradesh", "Easy", 2, 20, "Open", 1, "hritik"),       # starts tomorrow -> daily reminder
    ("Kedarkantha", "Uttarakhand", "Moderate", 6, 15, "Open", 20, "arjun"),
    ("Hampta Pass", "Himachal Pradesh", "Hard", 5, 12, "Open", 35, "hritik"),
    ("Kunnur Hills", "Tamil Nadu", "Easy", 3, 25, "Closed", 10, "priya"),
    ("Valley of Flowers", "Uttarakhand", "Moderate", 6, 18, "Pending", 60, None),   # no staff yet
    ("Kudremukh", "Karnataka", "Moderate", 2, 20, "Completed", -25, "priya"),     # last month -> monthly report
]

# (username, trek name, booking status, payment status)
BOOKINGS = [
    ("karan", "Triund Trek", "Booked", "Paid"),
    ("sneha", "Triund Trek", "Booked", "Pending"),
    ("vikram", "Kedarkantha", "Booked", "Paid"),
    ("ananya", "Kedarkantha", "Booked", "Pending"),
    ("karan", "Hampta Pass", "Booked", "Pending"),
    ("rohan", "Kunnur Hills", "Booked", "Paid"),
    ("karan", "Kudremukh", "Completed", "Paid"),
    ("sneha", "Kudremukh", "Completed", "Paid"),
    ("rohan", "Kudremukh", "Cancelled", "Pending"),
]


def add_person(username, name, contact, role):
    """Making one account. Returns the existing one if the username is taken."""
    person = User.query.filter_by(username=username).first()
    if person:
        print("  skip", username, "(already exists)")
        return person
    person = User(
        username=username,
        password=generate_password_hash(username + "123"),
        name=name,
        email=username + "@example.com",   # Mailpit catches every mail, so fake addresses are fine
        contact=contact,
        role=role,
    )
    db.session.add(person)
    db.session.flush()   # gives person an id now, the staff profile needs it
    print("  added", role, username)
    return person


with app.app_context():
    print("Staff:")
    for i, (username, name, years, special) in enumerate(STAFF):
        staff = add_person(username, name, "98765100%02d" % i, "staff")
        if staff.profile is None:
            db.session.add(StaffProfile(user_id=staff.id, experience_years=years, specialization=special))

    print("Users:")
    for username, name, contact in USERS:
        add_person(username, name, contact, "user")

    print("Treks:")
    for name, location, level, days, slots, status, starts_in, staff_name in TREKS:
        if Trek.query.filter_by(name=name).first():
            print("  skip", name, "(already exists)")
            continue
        start = today + timedelta(days=starts_in)
        staff = User.query.filter_by(username=staff_name).first() if staff_name else None
        db.session.add(Trek(
            name=name,
            location=location,
            difficulty=level,
            duration_days=days,
            total_slots=slots,
            available_slots=slots,   # fixed below once the bookings are in
            status=status,
            start_date=start,
            end_date=start + timedelta(days=days - 1),
            description="A %s day %s trek in %s." % (days, level.lower(), location),
            staff_id=staff.id if staff else None,
        ))
        print("  added", name, "-", status)
    db.session.flush()

    print("Bookings:")
    for username, trek_name, status, payment in BOOKINGS:
        user = User.query.filter_by(username=username).first()
        trek = Trek.query.filter_by(name=trek_name).first()
        if user.role != "user":
            print("  skip", username, "(this username belongs to a", user.role, "account)")
            continue
        if Booking.query.filter_by(user_id=user.id, trek_id=trek.id).first():
            print("  skip", username, "->", trek_name, "(already booked)")
            continue
        db.session.add(Booking(
            user_id=user.id,
            trek_id=trek.id,
            # booked a week before the trek starts (or 1 hour ago, if that is in the future)
            booking_date=min(datetime.combine(trek.start_date - timedelta(days=7), datetime.min.time()),
                             datetime.now() - timedelta(hours=1)),
            status=status,
            payment_status=payment,
        ))
        print("  added", username, "->", trek_name, "-", status)
    db.session.flush()

    # available slots = total slots - bookings that still hold a place (same helper the admin uses)
    for name, *rest in TREKS:
        trek = Trek.query.filter_by(name=name).first()
        recalc_slots(trek, trek.total_slots)

    db.session.commit()
    # so Browse Treks shows the new treks straight away (needs Redis running)
    try:
        clear_trek_cache()
    except Exception:
        print("Redis is not running, so the trek cache was not cleared. It expires by itself in 5 minutes.")
    print("Done. Password for every account = username + 123 (e.g. hritik / hritik123)")
