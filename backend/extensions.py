# Shared objects, made here (not in app.py) so that models.py, routes and jobs
# can all import them without circular imports.
# Each one is "connected" to the app later in app.py with obj.init_app(app).

from flask_sqlalchemy import SQLAlchemy
from flask_caching import Cache

db = SQLAlchemy()   # the database (SQLite), used by models.py
cache = Cache()     # Redis cache, used with @cache.cached(timeout=...) on API routes

# JWT object for login (tokens are made in routes/auth.py).

from flask_jwt_extended import JWTManager
jwt = JWTManager()
