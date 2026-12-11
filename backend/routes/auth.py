
# /api/login, /api/register and /api/me
# Register is for users only. Login generates a JWT token.
# /me checks whether the token is valid and returns user details.

from flask import Blueprint, request, jsonify
from flask_jwt_extended import (
    create_access_token,
    jwt_required,
    get_jwt_identity,
    get_jwt
)
from werkzeug.security import (
    generate_password_hash,
    check_password_hash
)

from models import User
from extensions import db

auth_bp = Blueprint("auth", __name__, url_prefix="/api")


# REGISTER
@auth_bp.route("/register", methods=["POST"])
def register():

    data = request.get_json()

    username = data.get("username")
    password = data.get("password")

    if not username or not password:
        return jsonify({"message": "Username and password required"}), 400

    existing_user = User.query.filter_by(username=username).first()

    if existing_user:
        return jsonify({"message": "Username already exists"}), 400

    new_user = User(
        username=username,
        name=data.get("name"),
        password=generate_password_hash(password),
        contact=data.get("contact"),
        role="user"

    )

    db.session.add(new_user)
    db.session.commit()

    return jsonify({"message": "Registration successful"}), 201


# LOGIN
@auth_bp.route("/login", methods=["POST"])
def login():

    data = request.get_json()

    username = data.get("username")
    password = data.get("password")

    user = User.query.filter_by(username=username).first()

    if not user or not check_password_hash(user.password, password):
        return jsonify({"message": "Invalid credentials"}), 401

    if user.is_blacklisted:
        return jsonify({"message": "User is blacklisted"}), 403

    token = create_access_token(
        identity=str(user.id),
        additional_claims={"role": user.role}
    )

    return jsonify({
        "access_token": token,
        "role": user.role
    }), 200


# GET CURRENT USER
@auth_bp.route("/me", methods=["GET"])
@jwt_required()
def me():

    # Get the logged-in user's ID from the JWT.
    user_id = get_jwt_identity()

    # Find the user in the database.
    user = db.session.get(User, int(user_id))

    if not user:
        return jsonify({"message": "User not found"}), 404

    return jsonify({
        "username": user.username,
        "role": get_jwt().get("role")
    }), 200
