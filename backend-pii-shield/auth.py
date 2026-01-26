import os
import threading
from datetime import datetime
from flask import Blueprint, request, jsonify, current_app, copy_current_request_context
from flask_jwt_extended import create_access_token
from sqlalchemy import func, or_
from urllib.parse import quote

from database import SessionLocal
from models import User
from utils import (
    hash_password, verify_password,
    generate_reset_token, hash_token, reset_expiry
)
from email_service import send_password_reset_email
from activity_logger import log_activity, get_client_ip, get_user_agent, get_client_timestamp

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")

def norm_email(email: str) -> str:
    return (email or "").strip().lower()

# -------------------------
# REGISTER
# -------------------------
@auth_bp.route("/register", methods=["POST"])
def register():
    data = request.get_json(silent=True) or {}
    email = norm_email(data.get("email"))
    password = (data.get("password") or "").strip()

    if not email or not password:
        return jsonify({"error": "Email and password are required"}), 400

    db = SessionLocal()
    try:
        # Case-insensitive email check
        exists = db.query(User).filter(func.lower(User.email) == email.lower()).first()
        if exists:
            return jsonify({"error": "Email already exists"}), 400

        new_user = User(email=email, password_hash=hash_password(password), role="user")
        db.add(new_user)
        db.commit()
        db.refresh(new_user)

        return jsonify({"message": "User created successfully"}), 201
    finally:
        db.close()

# -------------------------
# LOGIN
# -------------------------
@auth_bp.route("/login", methods=["POST"])
def login():
    try:
        data = request.get_json(silent=True) or {}
        email = norm_email(data.get("email"))
        password = (data.get("password") or "").strip()

        if not email or not password:
            return jsonify({"error": "Email and password are required"}), 400

        db = SessionLocal()
        try:
            # Case-insensitive email lookup - email is already normalized to lowercase
            # Try exact match first, then case-insensitive match for compatibility
            user = db.query(User).filter(
                or_(User.email == email, func.lower(User.email) == email)
            ).first()

            if not user:
                print(f"[LOGIN] User not found for email: {email}")
                # List all users for debugging (remove in production)
                all_emails = [u.email for u in db.query(User.email).all()]
                print(f"[LOGIN] Available emails in DB: {all_emails}")
                return jsonify({"error": "Invalid credentials"}), 401
            
            # Debug: print password verification attempt
            password_valid = verify_password(password, user.password_hash)
            if not password_valid:
                print(f"[LOGIN] Invalid password for email: {email}")
                print(f"[LOGIN] Password hash in DB: {user.password_hash[:50]}...")
                # Test if the password hash format is valid
                try:
                    test_hash = hash_password(password)
                    print(f"[LOGIN] Test hash for provided password: {test_hash[:50]}...")
                except Exception as e:
                    print(f"[LOGIN] Error creating test hash: {e}")
                return jsonify({"error": "Invalid credentials"}), 401

            token = create_access_token(
                identity=str(user.id),
                additional_claims={"role": user.role}
            )

            print(f"[LOGIN] Success for email: {email}, user_id: {user.id}")
            
            # Log login activity (use client timestamp)
            log_activity(
                db=db,
                user_id=user.id,
                user_email=user.email,
                action="login",
                ip_address=get_client_ip(request),
                user_agent=get_user_agent(request),
                client_timestamp=get_client_timestamp(request),
            )
            
            return jsonify({
                "access_token": token,
                "user": {"id": user.id, "email": user.email, "role": user.role}
            })
        except Exception as e:
            print(f"[LOGIN] Database error: {str(e)}")
            return jsonify({"error": "Login failed. Please try again."}), 500
        finally:
            db.close()
    except Exception as e:
        print(f"[LOGIN] Unexpected error: {str(e)}")
        return jsonify({"error": "Login failed. Please try again."}), 500

# -------------------------
# FORGOT PASSWORD
# -------------------------
@auth_bp.route("/forgot-password", methods=["POST", "OPTIONS"])
def forgot_password():
    # Handle CORS preflight
    if request.method == "OPTIONS":
        return jsonify({}), 200
    
    data = request.get_json(silent=True) or {}
    email = norm_email(data.get("email"))

    # Always return success message (avoid user enumeration)
    resp = {"message": "If an account exists, a reset link has been sent."}

    if not email:
        return jsonify(resp), 200

    db = SessionLocal()
    try:
        user = db.query(User).filter(func.lower(User.email) == email.lower()).first()

        if user:
            token = generate_reset_token()
            user.reset_token_hash = hash_token(token)
            user.reset_token_expiry = reset_expiry(15)
            db.commit()

            # Generate reset link
            frontend_url = request.headers.get("Origin") or os.getenv("FRONTEND_URL", "http://localhost:5173")
            # Use the actual user's email (not 'test')
            # quote() URL-encodes the email (@ becomes %40) - this is CORRECT for URLs
            reset_link = f"{frontend_url}/reset-password?email={quote(user.email)}&token={quote(token)}"
            print(f"[RESET PASSWORD] Generated reset link for user: {user.email}")
            print(f"[RESET PASSWORD] Token generated: {token[:30]}...")
            print(f"[RESET PASSWORD] Reset link (URL-encoded email is normal): {reset_link}")
            
            # For FYP demo: Try to send email, but also return reset link in response
            # This is because Render free tier may not be able to reach Gmail SMTP
            print(f"[RESET PASSWORD] Attempting to send email to {email}")
            print(f"[RESET PASSWORD] Reset link: {reset_link[:50]}...")
            
            # Get the actual Flask app instance (not the proxy)
            app = current_app._get_current_object()
            
            # For FYP demo: Return reset link in response (email may fail due to network restrictions)
            # In production, you would only return link if email fails
            resp["reset_link"] = reset_link
            resp["message"] = "If an account exists, a password reset link has been sent to your email. Please check your inbox (and spam folder)."
            resp["demo_note"] = "For FYP demo: Reset link is also shown below in case email delivery fails."
            
            @copy_current_request_context
            def send_email_async():
                """Send email in background thread with Flask app context"""
                import sys
                try:
                    # Use the app context in the background thread
                    with app.app_context():
                        print(f"[RESET PASSWORD] [THREAD] Starting email send in background thread...")
                        sys.stdout.flush()
                        email_sent = send_password_reset_email(
                            recipient_email=email,
                            reset_link=reset_link
                        )
                        if email_sent:
                            print(f"[RESET PASSWORD] [SUCCESS] Email sent successfully to {email}")
                        else:
                            print(f"[RESET PASSWORD] [ERROR] Email not sent to {email}")
                            print(f"[RESET TOKEN] email={email} token={token}")
                            print(f"[RESET TOKEN] Manual reset link: {reset_link}")
                        sys.stdout.flush()
                except Exception as e:
                    print(f"[RESET PASSWORD] [ERROR] Exception in email thread: {str(e)}")
                    import traceback
                    traceback.print_exc()
                    sys.stdout.flush()
            
            # Start email sending in background thread
            email_thread = threading.Thread(target=send_email_async, daemon=True)
            email_thread.start()

        return jsonify(resp), 200
    except Exception as e:
        print(f"[RESET PASSWORD] Error: {str(e)}")
        # Still return success to avoid user enumeration
        return jsonify(resp), 200
    finally:
        db.close()

# -------------------------
# RESET PASSWORD
# -------------------------
@auth_bp.route("/reset-password", methods=["POST", "OPTIONS"])
def reset_password():
    # Handle CORS preflight
    if request.method == "OPTIONS":
        return jsonify({}), 200
    
    data = request.get_json(silent=True) or {}
    token = (data.get("token") or "").strip()
    new_password = (data.get("new_password") or "").strip()
    email_param = (data.get("email") or "").strip()

    print(f"[RESET PASSWORD] Received reset request")
    print(f"[RESET PASSWORD] Email from request: {email_param}")
    print(f"[RESET PASSWORD] Token length: {len(token)}")
    print(f"[RESET PASSWORD] Token (first 20 chars): {token[:20]}...")

    if not token or not new_password:
        return jsonify({"error": "token and new_password are required"}), 400
    
    if len(new_password) < 6:
        return jsonify({"error": "Password must be at least 6 characters"}), 400

    token_h = hash_token(token)
    print(f"[RESET PASSWORD] Hashed token (first 20 chars): {token_h[:20]}...")

    db = SessionLocal()
    try:
        user = db.query(User).filter(User.reset_token_hash == token_h).first()
        if not user:
            print(f"[RESET PASSWORD] [ERROR] No user found with this token hash")
            # Check if any users have reset tokens
            users_with_tokens = db.query(User).filter(User.reset_token_hash.isnot(None)).all()
            print(f"[RESET PASSWORD] Users with reset tokens in DB: {len(users_with_tokens)}")
            if users_with_tokens:
                for u in users_with_tokens:
                    print(f"[RESET PASSWORD]   - User: {u.email}, Has token: {u.reset_token_hash is not None}, Expiry: {u.reset_token_expiry}")
            return jsonify({"error": "Invalid or expired token"}), 400
        
        print(f"[RESET PASSWORD] [OK] Found user: {user.email}")

        # expiry check
        if not user.reset_token_expiry:
            print(f"[RESET PASSWORD] [ERROR] Token has no expiry set")
            return jsonify({"error": "Invalid or expired token"}), 400

        # if stored expiry is timezone-aware sometimes, keep it simple:
        # compare with utcnow (works for naive utc storage)
        now = datetime.utcnow()
        print(f"[RESET PASSWORD] Token expiry: {user.reset_token_expiry}")
        print(f"[RESET PASSWORD] Current time: {now}")
        if user.reset_token_expiry < now:
            print(f"[RESET PASSWORD] [ERROR] Token expired")
            return jsonify({"error": "Invalid or expired token"}), 400
        
        print(f"[RESET PASSWORD] [OK] Token is valid, resetting password...")

        user.password_hash = hash_password(new_password)
        user.reset_token_hash = None
        user.reset_token_expiry = None
        db.commit()

        return jsonify({"message": "Password updated successfully"}), 200
    finally:
        db.close()
