# All settings in one place. app.py loads this file with app.config.from_pyfile("config.py").

# --- Email (Gmail SMTP) ---
# The real Gmail address + app password live in mail_secret.py, which is in
# .gitignore so it never goes to GitHub. A fresh copy of the project won't have
# it: copy mail_secret_example.py to mail_secret.py and fill it in.
# Without it the app still starts; only the emails (Celery jobs) can't be sent.
try:
    from mail_secret import MAIL_USERNAME, MAIL_PASSWORD
except ImportError:
    MAIL_USERNAME = ""
    MAIL_PASSWORD = ""
    print("mail_secret.py not found: emails are turned off (see mail_secret_example.py)")

import os

BASE_DIR = os.path.abspath(os.path.dirname(__file__))

# --- Flask + database (from MAD-1) ---
SECRET_KEY = "trek-secret-key"
SQLALCHEMY_DATABASE_URI = "sqlite:///" + os.path.join(BASE_DIR, "instance", "trekking.db")
SQLALCHEMY_TRACK_MODIFICATIONS = False

# --- Login (JWT) ---
JWT_SECRET_KEY = "DAMNIT-TREKKINGAPPV2.0-SECRET-KEY"  # for JWT. Keep it secret..
JWT_ACCESS_TOKEN_EXPIRES = False   # tokens never expire; user stays logged in until Logout

# --- Redis cache (Flask-Caching) ---
# Redis runs on port 6379 by default. Database 0 is used for the cache.
CACHE_TYPE = "RedisCache"
CACHE_REDIS_URL = "redis://localhost:6379/0"
CACHE_DEFAULT_TIMEOUT = 300          # seconds before a cached reply expires

# --- Celery (background jobs) ---
# Redis DB 1 stores job messages; DB 2 stores task results.
CELERY_BROKER_URL = "redis://localhost:6379/1"
CELERY_RESULT_BACKEND = "redis://localhost:6379/2"

# --- Email (Gmail SMTP) ---
ADMIN_EMAIL = MAIL_USERNAME   # monthly report goes here (the address in mail_secret.py)
MAIL_SERVER = "smtp.gmail.com"
MAIL_PORT = 587
MAIL_USERNAME = MAIL_USERNAME
MAIL_PASSWORD = MAIL_PASSWORD
MAIL_SENDER = MAIL_USERNAME 

# --- CSV export ---
EXPORT_FOLDER = os.path.join(BASE_DIR, "exports")
