import os

BASE_DIR = os.path.abspath(os.path.dirname(__file__))

SECRET_KEY = "trek-secret-key"
SQLALCHEMY_DATABASE_URI = "sqlite:///" + os.path.join(BASE_DIR, "instance", "trekking.db")
SQLALCHEMY_TRACK_MODIFICATIONS = False
