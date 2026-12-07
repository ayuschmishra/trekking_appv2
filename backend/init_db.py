"""Creating the database tables and the admin account.

Run this once before starting the app:
    python init_db.py

Running it again is safe, it will not create a second admin.
"""

import os
from werkzeug.security import generate_password_hash

from app import app
from models import db, User

# sqlite needs the folder to exist before it can make the file
os.makedirs(os.path.join(os.path.dirname(__file__), "instance"), exist_ok=True)

with app.app_context():
    db.create_all()
    print("Tables created:", ", ".join(db.metadata.tables.keys()))

    # The admin is never registered through a form, so it is added here.
    admin = User.query.filter_by(role="admin").first()

    if admin is None:
        admin = User(
            username="admin",
            password=generate_password_hash("admin123"),
            name="Administrator",
            email="admin@trekapp.com",
            contact="9999999999",
            role="admin",
            is_approved=True,
            is_blacklisted=False,
        )
        db.session.add(admin)
        db.session.commit()
        print("Admin account created -> username: admin, password: admin123")
    else:
        print("Admin account already exists, skipping.")
