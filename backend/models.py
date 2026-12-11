# Database tables. Based on MAD-1; db now comes from extensions.py.
# In V2 staff accounts are created by the admin, so there is no approval step for staff.

from datetime import datetime
# db is created in extensions.py and only imported here.
from extensions import db


# One table for all three roles. Admin, staff and trekkers all log in with the
# same fields, so keeping them together means login is written only once.
# The role column decides what a person is allowed to do.
class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(50), unique=True, nullable=False)
    password = db.Column(db.String(200), nullable=False)
    name = db.Column(db.String(100))
    email = db.Column(db.String(100))
    contact = db.Column(db.String(15))
    role = db.Column(db.String(10), nullable=False)          # admin / staff / user
    is_blacklisted = db.Column(db.Boolean, default=False)

    profile = db.relationship("StaffProfile", backref="user", uselist=False)
    treks = db.relationship("Trek", backref="staff")
    bookings = db.relationship("Booking", backref="user")

    def __repr__(self):
        return "<User %s (%s)>" % (self.username, self.role)


# Extra details that only make sense for a staff member, so they are kept out
# of the users table. One staff member has exactly one profile.
class StaffProfile(db.Model):
    __tablename__ = "staff_profiles"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), unique=True, nullable=False)
    experience_years = db.Column(db.Integer, default=0)
    specialization = db.Column(db.String(100))
    status = db.Column(db.String(20), default="Active")     # Active / Blacklisted

    def __repr__(self):
        return "<StaffProfile of user %s>" % self.user_id


class Trek(db.Model):
    __tablename__ = "treks"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    location = db.Column(db.String(100), nullable=False)
    difficulty = db.Column(db.String(20))                    # Easy / Moderate / Hard
    duration_days = db.Column(db.Integer)
    total_slots = db.Column(db.Integer, default=0)
    available_slots = db.Column(db.Integer, default=0)
    status = db.Column(db.String(20), default="Approved")    # Approved / Open / Closed / Pending / Completed  
    start_date = db.Column(db.Date)
    end_date = db.Column(db.Date)
    description = db.Column(db.Text)

    # filled in by admin when a staff member is assigned to this trek
    staff_id = db.Column(db.Integer, db.ForeignKey("users.id"))

    bookings = db.relationship("Booking", backref="trek")

    def __repr__(self):
        return "<Trek %s (%s)>" % (self.name, self.status)


class Booking(db.Model):
    __tablename__ = "bookings"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    trek_id = db.Column(db.Integer, db.ForeignKey("treks.id"), nullable=False)
    booking_date = db.Column(db.DateTime, default=datetime.now)
    status = db.Column(db.String(20), default="Booked")      # Booked / Cancelled / Completed
    payment_status = db.Column(db.String(20), default="Pending")

    def __repr__(self):
        return "<Booking %s user=%s trek=%s>" % (self.id, self.user_id, self.trek_id)
