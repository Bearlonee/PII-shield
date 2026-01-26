from functools import wraps
from flask import jsonify
from flask_jwt_extended import get_jwt


def role_required(required_role: str):
    """
    Usage:
      @jwt_required()
      @role_required("admin")
      def route(): ...
    """
    required_role = (required_role or "").lower().strip()

    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            claims = get_jwt() or {}
            role = (claims.get("role") or "").lower().strip()
            if role != required_role:
                return jsonify({"error": f"{required_role.capitalize()} access required"}), 403
            return fn(*args, **kwargs)

        return wrapper

    return decorator
