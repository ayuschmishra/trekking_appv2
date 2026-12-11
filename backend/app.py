# Creates the Flask app. Start it from inside backend/ with:  python app.py
# Then open http://localhost:5000 in the browser.

import os

from flask import Flask, send_from_directory

from extensions import db, cache, jwt

# Where the Vue files live: ../frontend, next to this backend folder.
FRONTEND_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "frontend")

# static_folder + static_url_path="" mean a request like /app.js or
# /pages/Login.js is answered straight from the frontend folder.
app = Flask(__name__, static_folder=FRONTEND_DIR, static_url_path="")
app.config.from_pyfile("config.py")

# Connect the shared objects from extensions.py to this app.
db.init_app(app)
cache.init_app(app)
jwt.init_app(app)

# Route blueprints are registered here (each file = one group of /api/... URLs)
from routes.auth import auth_bp        # /api/register, /api/login, /api/me
app.register_blueprint(auth_bp)
from routes.admin import admin_bp      # /api/admin/...  (admin only)
app.register_blueprint(admin_bp)
from routes.staff import staff_bp      # /api/staff/...  (staff only)
app.register_blueprint(staff_bp)

from routes.user import user_bp        # /api/user/...   (trekker only)
app.register_blueprint(user_bp)


@app.route("/")
def index():
    """Send the single Vue page. Vue Router handles every screen after this."""
    return send_from_directory(FRONTEND_DIR, "index.html")


if __name__ == "__main__":
    app.run(debug=True)
