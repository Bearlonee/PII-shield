from flask import Blueprint, jsonify
from flask_jwt_extended import jwt_required
from database import SessionLocal
from models import User, Scan
from rbac import roles_required

admin_bp = Blueprint("admin", __name__, url_prefix="/api/admin")

@admin_bp.route("/stats", methods=["GET"])
@jwt_required()
@roles_required("admin")
def stats():
    db = SessionLocal()
    try:
        total_users = db.query(User).count()
        total_scans = db.query(Scan).count()
        high_risk_scans = db.query(Scan).filter(Scan.risk_score >= 8).count()
        return jsonify({
            "total_users": total_users,
            "total_scans": total_scans,
            "high_risk_scans": high_risk_scans
        })
    finally:
        db.close()

@admin_bp.route("/users", methods=["GET"])
@jwt_required()
@roles_required("admin")
def list_users():
    db = SessionLocal()
    try:
        users = db.query(User).all()
        return jsonify([
            {"id": u.id, "email": u.email, "role": u.role}
            for u in users
        ])
    finally:
        db.close()
