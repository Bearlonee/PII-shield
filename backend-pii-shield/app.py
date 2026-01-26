from flask import Flask, request, jsonify, Response
from functools import wraps
from flask_cors import CORS
from flask_jwt_extended import JWTManager, jwt_required, get_jwt_identity
from sqlalchemy.orm import Session
from dotenv import load_dotenv
import os
import csv
import io
import json
from datetime import datetime, timezone, timedelta
from collections import Counter

from database import engine, Base, SessionLocal
from models import User, Scan, ActivityLog
from auth import auth_bp
from rbac import role_required
from email_service import init_mail
from activity_logger import log_activity, get_client_ip, get_user_agent, get_client_timestamp

from scraper import fetch_text
from pii_detector import detect_pii
from utils import compute_risk, normalize_findings, hash_password, verify_password

# Load environment variables from .env file (override existing env vars)
load_dotenv(override=True)

app = Flask(__name__)

app.config["JWT_SECRET_KEY"] = os.getenv("JWT_SECRET_KEY", "super-secret-key-change-this")
app.config["JWT_ACCESS_TOKEN_EXPIRES"] = False

# Initialize email service (will load from .env file)
init_mail(app)

# Print email configuration status on startup
print("=" * 60)
print("Backend Starting - Email Configuration Check")
print("=" * 60)
mail_username = app.config.get('MAIL_USERNAME')
mail_password = app.config.get('MAIL_PASSWORD')
print(f"MAIL_USERNAME: {mail_username if mail_username else 'NOT SET'}")
print(f"MAIL_PASSWORD: {'SET' if mail_password else 'NOT SET'}")
if mail_username and mail_password:
    print("[OK] Email service is configured and ready!")
else:
    print("[WARNING] Email service is NOT configured!")
    print("   Make sure .env file exists with MAIL_USERNAME and MAIL_PASSWORD")
print("=" * 60)
print()

jwt = JWTManager(app)

# Get frontend URL from environment variable (for production) or use localhost (for development)
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173")
allowed_origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://[::1]:5173",
]
# Add production frontend URL if provided
if FRONTEND_URL and FRONTEND_URL not in allowed_origins:
    allowed_origins.append(FRONTEND_URL)

# Function to check if origin is allowed (supports Vercel preview URLs)
# Flask-CORS expects this to return True/False
def is_allowed_origin(origin):
    if not origin:
        return False
    # Allow localhost origins
    if origin.startswith("http://localhost") or origin.startswith("http://127.0.0.1"):
        return True
    # Allow any Vercel URL (main domain and preview URLs)
    if "vercel.app" in origin:
        return True
    # Allow the configured FRONTEND_URL
    if origin == FRONTEND_URL:
        return True
    # Check against allowed_origins list
    return origin in allowed_origins

CORS(
    app,
    origin=is_allowed_origin,  # Use origin parameter for dynamic checking
    resources={r"/api/*": {
        "allow_headers": ["Content-Type", "Authorization", "X-Client-Timestamp", "X-Admin-Secret"],
        "methods": ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    }},
    supports_credentials=True,
)

Base.metadata.create_all(bind=engine)
app.register_blueprint(auth_bp)

def iso(dt):
    """Convert datetime to ISO format string with UTC timezone"""
    if not dt:
        return None
    # SQLite returns naive datetimes (no timezone info)
    # We assume they are in the server's local timezone, then convert to UTC
    # This ensures the frontend can convert from UTC to user's local timezone
    if dt.tzinfo is None:
        # Get server's local timezone offset
        import time
        # time.timezone is offset in seconds west of UTC (negative for timezones east of UTC)
        # For Malaysia (UTC+8), we need +08:00, so offset should be +28800 seconds
        # time.timezone is negative for timezones ahead of UTC, so we negate it
        if time.daylight and time.localtime().tm_isdst:
            # Daylight saving time is in effect
            offset_seconds = -time.altzone
        else:
            # Standard time
            offset_seconds = -time.timezone
        local_tz = timezone(timedelta(seconds=offset_seconds))
        # Make naive datetime timezone-aware (assume it's in server's local timezone)
        dt = dt.replace(tzinfo=local_tz)
        # Convert to UTC
        dt = dt.astimezone(timezone.utc)
    elif dt.tzinfo != timezone.utc:
        # If it's timezone-aware but not UTC, convert to UTC
        dt = dt.astimezone(timezone.utc)
    # Return ISO format with 'Z' suffix for UTC (more explicit)
    # Handle both '+00:00' and '+00:00.000000' formats
    iso_str = dt.isoformat()
    if iso_str.endswith('+00:00'):
        return iso_str.replace('+00:00', 'Z')
    elif '+00:00' in iso_str:
        # Handle microseconds: '2026-01-04T09:37:57.123456+00:00' -> '2026-01-04T09:37:57.123456Z'
        return iso_str.replace('+00:00', 'Z')
    return iso_str

def get_current_user(db: Session):
    user_id = get_jwt_identity()
    if not user_id:
        return None
    return db.query(User).filter(User.id == int(user_id)).first()

@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({"ok": True})

@app.route("/api/healthz", methods=["GET"])
def healthz():
    """Health check endpoint for Render (alternative path)"""
    return jsonify({"ok": True})

@app.route("/api/create-admin", methods=["POST", "OPTIONS"])
def create_admin():
    """
    Temporary endpoint to create an admin account.
    Protected by ADMIN_SECRET environment variable.
    After creating admin, remove this endpoint or set ADMIN_SECRET to empty.
    """
    # Handle CORS preflight
    if request.method == "OPTIONS":
        response = jsonify({})
        response.headers.add("Access-Control-Allow-Origin", FRONTEND_URL if FRONTEND_URL.startswith("http") else "*")
        response.headers.add("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Client-Timestamp, X-Admin-Secret")
        response.headers.add("Access-Control-Allow-Methods", "POST, OPTIONS")
        return response, 200
    
    # Check for admin secret (set this in Render environment variables)
    admin_secret = os.getenv("ADMIN_SECRET", "CHANGE_THIS_SECRET")
    provided_secret = request.headers.get("X-Admin-Secret") or (request.json.get("secret") if request.is_json else None)
    
    if admin_secret == "CHANGE_THIS_SECRET" or not provided_secret or provided_secret != admin_secret:
        return jsonify({"error": "Unauthorized. Admin secret required."}), 401
    
    data = request.get_json() or {}
    email = (data.get("email") or "admin@pii-shield.com").strip().lower()
    password = (data.get("password") or "admin123").strip()
    
    if not email or not password:
        return jsonify({"error": "Email and password are required"}), 400
    
    db = SessionLocal()
    try:
        # Check if admin already exists
        existing = db.query(User).filter(User.email == email).first()
        if existing:
            # Update existing user to admin
            existing.password_hash = hash_password(password)
            existing.role = "admin"
            db.commit()
            db.refresh(existing)
            response = jsonify({
                "message": "Admin account updated successfully",
                "email": existing.email,
                "role": existing.role,
                "id": existing.id
            })
            response.headers.add("Access-Control-Allow-Origin", FRONTEND_URL if FRONTEND_URL.startswith("http") else "*")
            return response, 200
        
        # Create new admin user
        admin_user = User(
            email=email,
            password_hash=hash_password(password),
            role="admin"
        )
        db.add(admin_user)
        db.commit()
        db.refresh(admin_user)
        
        response = jsonify({
            "message": "Admin account created successfully",
            "email": admin_user.email,
            "role": admin_user.role,
            "id": admin_user.id,
            "warning": "⚠️ Change the password after first login!"
        })
        response.headers.add("Access-Control-Allow-Origin", FRONTEND_URL if FRONTEND_URL.startswith("http") else "*")
        return response, 201
        
    except Exception as e:
        db.rollback()
        return jsonify({"error": f"Failed to create admin: {str(e)}"}), 500
    finally:
        db.close()

@app.route("/api/me", methods=["GET"])
@jwt_required()
def me():
    db: Session = SessionLocal()
    try:
        user = get_current_user(db)
        if not user:
            return jsonify({"error": "User not found"}), 401
        return jsonify({"id": user.id, "email": user.email, "role": user.role})
    finally:
        db.close()

@app.route("/api/profile", methods=["GET"])
@jwt_required()
def get_profile():
    """Get current user's profile information"""
    db: Session = SessionLocal()
    try:
        user = get_current_user(db)
        if not user:
            return jsonify({"error": "User not found"}), 401
        
        return jsonify({
            "id": user.id,
            "email": user.email,
            "role": user.role,
        })
    finally:
        db.close()

@app.route("/api/profile", methods=["PATCH"])
@jwt_required()
def update_profile():
    """Update user profile (email)"""
    db: Session = SessionLocal()
    try:
        user = get_current_user(db)
        if not user:
            return jsonify({"error": "User not found"}), 401
        
        data = request.get_json(silent=True) or {}
        new_email = (data.get("email") or "").strip().lower()
        
        if not new_email:
            return jsonify({"error": "Email is required"}), 400
        
        # Validate email format
        import re
        email_pattern = r'^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'
        if not re.match(email_pattern, new_email):
            return jsonify({"error": "Invalid email format"}), 400
        
        # Check if email is already taken by another user
        existing_user = db.query(User).filter(
            User.email == new_email,
            User.id != user.id
        ).first()
        
        if existing_user:
            return jsonify({"error": "Email already in use"}), 400
        
        # Store old email for logging
        old_email = user.email
        
        # Update email
        user.email = new_email
        db.commit()
        
        # Log profile update (use client timestamp)
        log_activity(
            db=db,
            user_id=user.id,
            user_email=user.email,
            action="update_profile",
            resource_type="profile",
            resource_id=user.id,
            details=f"Updated email from {old_email} to {new_email}",
            ip_address=get_client_ip(request),
            user_agent=get_user_agent(request),
            client_timestamp=get_client_timestamp(request),
        )
        
        return jsonify({
            "message": "Profile updated successfully",
            "user": {
                "id": user.id,
                "email": user.email,
                "role": user.role
            }
        })
    except Exception as e:
        db.rollback()
        return jsonify({"error": f"Failed to update profile: {str(e)}"}), 500
    finally:
        db.close()

@app.route("/api/profile/change-password", methods=["POST"])
@jwt_required()
def change_password():
    """Change user password (requires current password)"""
    db: Session = SessionLocal()
    try:
        user = get_current_user(db)
        if not user:
            return jsonify({"error": "User not found"}), 401
        
        data = request.get_json(silent=True) or {}
        current_password = data.get("current_password", "")
        new_password = data.get("new_password", "")
        
        if not current_password or not new_password:
            return jsonify({"error": "Current password and new password are required"}), 400
        
        # Verify current password
        if not verify_password(current_password, user.password_hash):
            return jsonify({"error": "Current password is incorrect"}), 400
        
        # Validate new password
        if len(new_password) < 6:
            return jsonify({"error": "New password must be at least 6 characters long"}), 400
        
        # Update password
        old_hash = user.password_hash
        user.password_hash = hash_password(new_password)
        db.commit()
        db.refresh(user)  # Refresh to ensure the change is persisted
        
        # Verify the password was actually changed
        if not verify_password(new_password, user.password_hash):
            print(f"[CHANGE PASSWORD] ERROR: Password change verification failed for user {user.email}")
            db.rollback()
            user.password_hash = old_hash
            db.commit()
            return jsonify({"error": "Failed to update password. Please try again."}), 500
        
        print(f"[CHANGE PASSWORD] Successfully changed password for user {user.email}")
        
        # Log password change (use client timestamp)
        log_activity(
            db=db,
            user_id=user.id,
            user_email=user.email,
            action="change_password",
            resource_type="profile",
            resource_id=user.id,
            details="Password changed",
            ip_address=get_client_ip(request),
            user_agent=get_user_agent(request),
            client_timestamp=get_client_timestamp(request),
        )
        
        return jsonify({"message": "Password changed successfully"})
    except Exception as e:
        db.rollback()
        return jsonify({"error": f"Failed to change password: {str(e)}"}), 500
    finally:
        db.close()

@app.route("/api/scan", methods=["POST"])
@jwt_required()
def scan_url():
    db: Session = SessionLocal()
    try:
        user = get_current_user(db)
        if not user:
            return jsonify({"error": "User not found"}), 401

        data = request.get_json(silent=True) or {}
        url = (data.get("url") or "").strip()
        if not url:
            return jsonify({"error": "URL is required"}), 400

        text_content = fetch_text(url)
        if not text_content:
            return jsonify({"error": "Failed to scrape website"}), 502

        findings = normalize_findings(detect_pii(text_content) or [])
        risk_score = compute_risk(findings)

        # Store current time - SQLite will store as-is
        # We'll ensure timezone info when retrieving
        current_time = datetime.now()
        scan = Scan(
            url=url,
            findings=findings,      # IMPORTANT: store normalized schema only
            risk_score=risk_score,
            user_id=user.id,
            created_at=current_time,
        )
        db.add(scan)
        db.commit()
        db.refresh(scan)

        # Log scan activity (use client timestamp)
        log_activity(
            db=db,
            user_id=user.id,
            user_email=user.email,
            action="scan",
            resource_type="scan",
            resource_id=scan.id,
            details=f"Scanned URL: {url[:100]}, Risk: {risk_score}, Findings: {len(findings)}",
            ip_address=get_client_ip(request),
            user_agent=get_user_agent(request),
            client_timestamp=get_client_timestamp(request),
        )

        return jsonify({
            "log_id": scan.id,
            "url": scan.url,
            "risk_score": scan.risk_score,
            "findings": scan.findings,
            "created_at": iso(scan.created_at),
        })
    except Exception as e:
        return jsonify({"error": f"Scan failed: {str(e)}"}), 500
    finally:
        db.close()

@app.route("/api/scans", methods=["GET"])
@jwt_required()
def list_scans():
    db: Session = SessionLocal()
    try:
        user = get_current_user(db)
        if not user:
            return jsonify({"error": "User not found"}), 401

        rows = (
            db.query(Scan)
            .filter(Scan.user_id == user.id)
            .order_by(Scan.created_at.desc())
            .limit(50)
            .all()
        )

        return jsonify([{
            "id": r.id,
            "url": r.url,
            "risk_score": r.risk_score,
            "created_at": iso(r.created_at) if r.created_at else None,
            "findings_count": len(normalize_findings(r.findings)),
            "is_favorite": bool(getattr(r, "is_favorite", 0)),
            "tags": getattr(r, "tags", None) or "",
        } for r in rows])
    finally:
        db.close()

@app.route("/api/scans/<int:scan_id>", methods=["DELETE"])
@jwt_required()
def delete_scan(scan_id):
    """Delete a scan (users can only delete their own scans)"""
    db: Session = SessionLocal()
    try:
        user = get_current_user(db)
        if not user:
            return jsonify({"error": "User not found"}), 401

        # Find the scan and verify ownership
        scan = (
            db.query(Scan)
            .filter(Scan.id == scan_id, Scan.user_id == user.id)
            .first()
        )
        
        if not scan:
            return jsonify({"error": "Scan not found or you don't have permission to delete it"}), 404
        
        # Store URL for response message
        scan_url = scan.url
        
        # Log deletion activity (use client timestamp)
        log_activity(
            db=db,
            user_id=user.id,
            user_email=user.email,
            action="delete_scan",
            resource_type="scan",
            resource_id=scan_id,
            details=f"Deleted scan for URL: {scan_url[:100]}",
            ip_address=get_client_ip(request),
            user_agent=get_user_agent(request),
            client_timestamp=get_client_timestamp(request),
        )
        
        # Delete the scan
        db.delete(scan)
        db.commit()
        
        return jsonify({"message": f"Scan for {scan_url} has been deleted successfully"}), 200
    except Exception as e:
        db.rollback()
        return jsonify({"error": f"Failed to delete scan: {str(e)}"}), 500
    finally:
        db.close()

@app.route("/api/scans/<int:scan_id>/favorite", methods=["PATCH"])
@jwt_required()
def toggle_favorite(scan_id):
    """Toggle favorite status of a scan"""
    db: Session = SessionLocal()
    try:
        user = get_current_user(db)
        if not user:
            return jsonify({"error": "User not found"}), 401

        scan = (
            db.query(Scan)
            .filter(Scan.id == scan_id, Scan.user_id == user.id)
            .first()
        )
        
        if not scan:
            return jsonify({"error": "Scan not found or you don't have permission"}), 404
        
        # Toggle favorite (0 = false, 1 = true)
        current_fav = getattr(scan, "is_favorite", 0) or 0
        scan.is_favorite = 1 if current_fav == 0 else 0
        db.commit()
        
        return jsonify({
            "message": "Favorite status updated",
            "is_favorite": bool(scan.is_favorite)
        }), 200
    except Exception as e:
        db.rollback()
        return jsonify({"error": f"Failed to update favorite: {str(e)}"}), 500
    finally:
        db.close()

@app.route("/api/scans/<int:scan_id>/tags", methods=["PATCH"])
@jwt_required()
def update_tags(scan_id):
    """Update tags for a scan"""
    db: Session = SessionLocal()
    try:
        user = get_current_user(db)
        if not user:
            return jsonify({"error": "User not found"}), 401

        scan = (
            db.query(Scan)
            .filter(Scan.id == scan_id, Scan.user_id == user.id)
            .first()
        )
        
        if not scan:
            return jsonify({"error": "Scan not found or you don't have permission"}), 404
        
        data = request.get_json()
        tags = data.get("tags", "").strip() if data else ""
        
        # Validate tags (comma-separated, max 500 chars)
        if len(tags) > 500:
            return jsonify({"error": "Tags too long (max 500 characters)"}), 400
        
        scan.tags = tags
        db.commit()
        
        return jsonify({
            "message": "Tags updated",
            "tags": scan.tags or ""
        }), 200
    except Exception as e:
        db.rollback()
        return jsonify({"error": f"Failed to update tags: {str(e)}"}), 500
    finally:
        db.close()

@app.route("/api/analytics", methods=["GET"])
@jwt_required()
def get_analytics():
    """Get analytics data for charts and visualizations"""
    db: Session = SessionLocal()
    try:
        user = get_current_user(db)
        if not user:
            return jsonify({"error": "User not found"}), 401

        # Get all user's scans
        scans = (
            db.query(Scan)
            .filter(Scan.user_id == user.id)
            .order_by(Scan.created_at.desc())
            .all()
        )

        # 1. PII Type Distribution
        pii_type_counter = Counter()
        for scan in scans:
            findings = normalize_findings(scan.findings)
            for finding in findings:
                pii_type = finding.get("type", "Unknown")
                pii_type_counter[pii_type] += 1
        
        pii_type_distribution = [
            {"name": pii_type, "value": count}
            for pii_type, count in pii_type_counter.most_common(10)
        ]

        # 2. Risk Score Trends Over Time (last 30 days)
        thirty_days_ago = datetime.now() - timedelta(days=30)
        recent_scans = [s for s in scans if s.created_at and s.created_at >= thirty_days_ago]
        
        # Group by date
        risk_trends = {}
        for scan in recent_scans:
            if scan.created_at:
                date_key = scan.created_at.strftime("%Y-%m-%d")
                if date_key not in risk_trends:
                    risk_trends[date_key] = {"date": date_key, "avg_risk": 0, "count": 0, "total_risk": 0}
                risk_trends[date_key]["count"] += 1
                risk_trends[date_key]["total_risk"] += scan.risk_score or 0
        
        # Calculate averages
        risk_trends_list = []
        for date_key in sorted(risk_trends.keys()):
            data = risk_trends[date_key]
            data["avg_risk"] = data["total_risk"] / data["count"] if data["count"] > 0 else 0
            risk_trends_list.append({
                "date": data["date"],
                "avgRisk": round(data["avg_risk"], 2),
                "scanCount": data["count"]
            })

        # 3. Scan Frequency (last 7 days)
        seven_days_ago = datetime.now() - timedelta(days=7)
        recent_week_scans = [s for s in scans if s.created_at and s.created_at >= seven_days_ago]
        
        scan_frequency = {}
        for scan in recent_week_scans:
            if scan.created_at:
                date_key = scan.created_at.strftime("%Y-%m-%d")
                scan_frequency[date_key] = scan_frequency.get(date_key, 0) + 1
        
        # Fill in missing days
        scan_frequency_list = []
        for i in range(7):
            date = (datetime.now() - timedelta(days=6-i)).strftime("%Y-%m-%d")
            scan_frequency_list.append({
                "date": date,
                "count": scan_frequency.get(date, 0)
            })

        # 4. Top URLs by PII Count
        url_pii_counts = []
        for scan in scans:
            findings = normalize_findings(scan.findings)
            pii_count = len(findings)
            if pii_count > 0:
                url_pii_counts.append({
                    "url": scan.url[:50] + "..." if len(scan.url) > 50 else scan.url,
                    "piiCount": pii_count,
                    "riskScore": scan.risk_score or 0
                })
        
        # Sort by PII count and take top 10
        top_urls = sorted(url_pii_counts, key=lambda x: x["piiCount"], reverse=True)[:10]

        # 5. Overall Statistics
        total_scans = len(scans)
        total_pii = sum(len(normalize_findings(s.findings)) for s in scans)
        avg_risk = sum(s.risk_score or 0 for s in scans) / total_scans if total_scans > 0 else 0
        high_risk_scans = len([s for s in scans if (s.risk_score or 0) >= 8])

        return jsonify({
            "piiTypeDistribution": pii_type_distribution,
            "riskTrends": risk_trends_list,
            "scanFrequency": scan_frequency_list,
            "topUrls": top_urls,
            "statistics": {
                "totalScans": total_scans,
                "totalPII": total_pii,
                "avgRiskScore": round(avg_risk, 2),
                "highRiskScans": high_risk_scans
            }
        })
    except Exception as e:
        return jsonify({"error": f"Failed to get analytics: {str(e)}"}), 500
    finally:
        db.close()

@app.route("/api/results/<int:log_id>", methods=["GET"])
@jwt_required()
def get_results(log_id):
    db: Session = SessionLocal()
    try:
        user = get_current_user(db)
        if not user:
            return jsonify({"error": "User not found"}), 401

        scan = (
            db.query(Scan)
            .filter(Scan.id == log_id, Scan.user_id == user.id)
            .first()
        )
        if not scan:
            return jsonify({"error": "Scan not found"}), 404

        findings = normalize_findings(scan.findings)

        return jsonify({
            "id": scan.id,
            "url": scan.url,
            "risk_score": scan.risk_score,
            "findings": findings,  # IMPORTANT: always return normalized
            "created_at": iso(scan.created_at),
        })
    finally:
        db.close()

@app.route("/api/results/<int:log_id>/export/<format>", methods=["GET"])
@jwt_required()
def export_results(log_id, format):
    """
    Export scan results in CSV, PDF, or JSON format.
    Query parameter: ?masked=true (default: false) - export masked values instead of raw
    """
    db: Session = SessionLocal()
    try:
        user = get_current_user(db)
        if not user:
            return jsonify({"error": "User not found"}), 401

        scan = (
            db.query(Scan)
            .filter(Scan.id == log_id, Scan.user_id == user.id)
            .first()
        )
        if not scan:
            return jsonify({"error": "Scan not found"}), 404

        findings = normalize_findings(scan.findings)
        use_masked = request.args.get("masked", "false").lower() == "true"

        if format.lower() == "csv":
            return export_csv(scan, findings, use_masked)
        elif format.lower() == "pdf":
            return export_pdf(scan, findings, use_masked)
        elif format.lower() == "json":
            return export_json(scan, findings, use_masked)
        else:
            return jsonify({"error": f"Unsupported format: {format}. Use csv, pdf, or json"}), 400
    finally:
        db.close()

def export_csv(scan, findings, use_masked):
    """Export scan results as CSV"""
    output = io.StringIO()
    writer = csv.writer(output)
    
    # Header
    writer.writerow(["PII Shield - Scan Results Export"])
    writer.writerow([])
    writer.writerow(["Scan ID", scan.id])
    writer.writerow(["URL", scan.url])
    writer.writerow(["Risk Score", scan.risk_score])
    writer.writerow(["Scan Date", iso(scan.created_at)])
    writer.writerow(["Total Findings", len(findings)])
    writer.writerow([])
    
    # Findings table
    writer.writerow(["Type", "Confidence", "Value", "Item Risk"])
    for f in findings:
        value = f.get("masked_value") if use_masked else f.get("raw_value")
        writer.writerow([
            f.get("type", ""),
            f"{f.get('confidence', 0) * 100:.1f}%" if f.get("confidence") else "-",
            value or "",
            f.get("item_risk", 0)
        ])
    
    output.seek(0)
    filename = f"pii_scan_{scan.id}_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv"
    
    return Response(
        output.getvalue(),
        mimetype="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )

def export_pdf(scan, findings, use_masked):
    """Export scan results as PDF"""
    try:
        from reportlab.lib.pagesizes import letter
        from reportlab.lib import colors
        from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
        from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
        from reportlab.lib.units import inch
        
        buffer = io.BytesIO()
        doc = SimpleDocTemplate(buffer, pagesize=letter)
        story = []
        styles = getSampleStyleSheet()
        
        # Title
        title_style = ParagraphStyle(
            "CustomTitle",
            parent=styles["Heading1"],
            fontSize=18,
            textColor=colors.HexColor("#1e293b"),
            spaceAfter=12,
        )
        story.append(Paragraph("PII Shield - Scan Results Report", title_style))
        story.append(Spacer(1, 0.2 * inch))
        
        # Scan info
        info_data = [
            ["Scan ID:", str(scan.id)],
            ["URL:", scan.url],
            ["Risk Score:", str(scan.risk_score)],
            ["Scan Date:", iso(scan.created_at) or "N/A"],
            ["Total Findings:", str(len(findings))],
        ]
        info_table = Table(info_data, colWidths=[2 * inch, 4.5 * inch])
        info_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#f1f5f9")),
            ("TEXTCOLOR", (0, 0), (-1, -1), colors.black),
            ("ALIGN", (0, 0), (-1, -1), "LEFT"),
            ("FONTNAME", (0, 0), (-1, -1), "Helvetica"),
            ("FONTSIZE", (0, 0), (-1, -1), 10),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
            ("TOPPADDING", (0, 0), (-1, -1), 8),
            ("GRID", (0, 0), (-1, -1), 1, colors.grey),
        ]))
        story.append(info_table)
        story.append(Spacer(1, 0.3 * inch))
        
        # Findings table
        if findings:
            story.append(Paragraph("PII Findings", styles["Heading2"]))
            story.append(Spacer(1, 0.1 * inch))
            
            # Table headers
            table_data = [["Type", "Confidence", "Value", "Item Risk"]]
            
            # Table rows
            for f in findings:
                value = f.get("masked_value") if use_masked else f.get("raw_value")
                conf = f"{f.get('confidence', 0) * 100:.1f}%" if f.get("confidence") else "-"
                table_data.append([
                    f.get("type", ""),
                    conf,
                    value or "",
                    str(f.get("item_risk", 0))
                ])
            
            findings_table = Table(table_data, colWidths=[1.2 * inch, 1 * inch, 3.3 * inch, 0.8 * inch])
            findings_table.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#334155")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.whitesmoke),
                ("ALIGN", (0, 0), (-1, -1), "LEFT"),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, 0), 10),
                ("BOTTOMPADDING", (0, 0), (-1, 0), 10),
                ("TOPPADDING", (0, 0), (-1, 0), 10),
                ("BACKGROUND", (0, 1), (-1, -1), colors.white),
                ("TEXTCOLOR", (0, 1), (-1, -1), colors.black),
                ("FONTNAME", (0, 1), (-1, -1), "Helvetica"),
                ("FONTSIZE", (0, 1), (-1, -1), 9),
                ("GRID", (0, 0), (-1, -1), 1, colors.grey),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f8fafc")]),
            ]))
            story.append(findings_table)
        else:
            story.append(Paragraph("No PII findings detected.", styles["Normal"]))
        
        # Build PDF
        doc.build(story)
        buffer.seek(0)
        
        filename = f"pii_scan_{scan.id}_{datetime.now().strftime('%Y%m%d_%H%M%S')}.pdf"
        
        return Response(
            buffer.getvalue(),
            mimetype="application/pdf",
            headers={"Content-Disposition": f"attachment; filename={filename}"}
        )
    except ImportError:
        return jsonify({"error": "PDF export requires reportlab library. Install with: pip install reportlab"}), 500

def export_json(scan, findings, use_masked):
    """Export scan results as JSON"""
    export_data = {
        "scan_id": scan.id,
        "url": scan.url,
        "risk_score": scan.risk_score,
        "created_at": iso(scan.created_at),
        "total_findings": len(findings),
        "export_date": datetime.now().isoformat(),
        "export_format": "masked" if use_masked else "raw",
        "findings": []
    }
    
    for f in findings:
        finding = {
            "type": f.get("type", ""),
            "confidence": f.get("confidence"),
            "item_risk": f.get("item_risk", 0),
        }
        if use_masked:
            finding["masked_value"] = f.get("masked_value", "")
        else:
            finding["raw_value"] = f.get("raw_value", "")
        
        export_data["findings"].append(finding)
    
    filename = f"pii_scan_{scan.id}_{datetime.now().strftime('%Y%m%d_%H%M%S')}.json"
    
    return Response(
        json.dumps(export_data, indent=2),
        mimetype="application/json",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )

# -----------------------
# ADMIN
# -----------------------
@app.route("/api/admin/stats", methods=["GET"])
@jwt_required()
@role_required("admin")
def admin_stats():
    db: Session = SessionLocal()
    try:
        users = db.query(User).count()
        scans = db.query(Scan).all()

        total_scans = len(scans)
        total_findings = sum(len(normalize_findings(s.findings)) for s in scans)
        high_risk_scans = sum(1 for s in scans if (s.risk_score or 0) >= 8)

        return jsonify({
            "total_users": users,
            "total_scans": total_scans,
            "total_findings": total_findings,
            "high_risk_scans": high_risk_scans,
        })
    finally:
        db.close()

@app.route("/api/admin/users", methods=["GET"])
@jwt_required()
@role_required("admin")
def admin_users():
    db: Session = SessionLocal()
    try:
        rows = db.query(User).order_by(User.id.asc()).all()
        return jsonify([{"id": u.id, "email": u.email, "role": u.role} for u in rows])
    finally:
        db.close()

@app.route("/api/admin/users/<int:user_id>", methods=["DELETE"])
@jwt_required()
@role_required("admin")
def delete_user(user_id):
    db: Session = SessionLocal()
    try:
        # Get current admin user
        current_user = get_current_user(db)
        if not current_user:
            return jsonify({"error": "User not found"}), 401
        
        # Prevent admin from deleting themselves
        if current_user.id == user_id:
            return jsonify({"error": "You cannot delete your own account"}), 400
        
        # Find the user to delete
        user_to_delete = db.query(User).filter(User.id == user_id).first()
        if not user_to_delete:
            return jsonify({"error": "User not found"}), 404
        
        # Store email for response
        deleted_email = user_to_delete.email
        
        # Log admin action (use client timestamp)
        log_activity(
            db=db,
            user_id=current_user.id,
            user_email=current_user.email,
            action="admin_delete_user",
            resource_type="user",
            resource_id=user_id,
            details=f"Admin deleted user: {deleted_email}",
            ip_address=get_client_ip(request),
            user_agent=get_user_agent(request),
            client_timestamp=get_client_timestamp(request),
        )
        
        # Delete the user (cascade will delete their scans automatically)
        db.delete(user_to_delete)
        db.commit()
        
        return jsonify({"message": f"User {deleted_email} has been deleted successfully"}), 200
    except Exception as e:
        db.rollback()
        return jsonify({"error": f"Failed to delete user: {str(e)}"}), 500
    finally:
        db.close()

# -----------------------
# ACTIVITY LOGS / AUDIT TRAIL
# -----------------------
@app.route("/api/activity-logs", methods=["GET"])
@jwt_required()
@role_required("admin")
def get_activity_logs():
    """Get activity logs with optional filtering (admin only)"""
    db: Session = SessionLocal()
    try:
        user = get_current_user(db)
        if not user:
            return jsonify({"error": "User not found"}), 401

        # Get query parameters
        action_filter = request.args.get("action")
        user_filter = request.args.get("user_id")
        date_from = request.args.get("date_from")
        date_to = request.args.get("date_to")
        limit = int(request.args.get("limit", 100))
        offset = int(request.args.get("offset", 0))

        # Build query - admins can see all logs
        query = db.query(ActivityLog)
        
        if user_filter:
            query = query.filter(ActivityLog.user_id == int(user_filter))

        # Apply filters
        if action_filter:
            query = query.filter(ActivityLog.action == action_filter)
        
        if date_from:
            try:
                date_from_dt = datetime.fromisoformat(date_from.replace("Z", "+00:00"))
                query = query.filter(ActivityLog.created_at >= date_from_dt)
            except:
                pass
        
        if date_to:
            try:
                date_to_dt = datetime.fromisoformat(date_to.replace("Z", "+00:00"))
                query = query.filter(ActivityLog.created_at <= date_to_dt)
            except:
                pass

        # Get total count before pagination
        total_count = query.count()

        # Apply pagination and ordering
        logs = (
            query.order_by(ActivityLog.created_at.desc())
            .limit(limit)
            .offset(offset)
            .all()
        )

        return jsonify({
            "logs": [{
                "id": log.id,
                "user_id": log.user_id,
                "user_email": log.user_email,
                "action": log.action,
                "resource_type": log.resource_type,
                "resource_id": log.resource_id,
                "details": log.details,
                "ip_address": log.ip_address,
                "user_agent": log.user_agent,
                "created_at": iso(log.created_at) if log.created_at else None,
            } for log in logs],
            "total": total_count,
            "limit": limit,
            "offset": offset
        })
    except Exception as e:
        return jsonify({"error": f"Failed to get activity logs: {str(e)}"}), 500
    finally:
        db.close()

@app.route("/api/activity-logs/export", methods=["GET"])
@jwt_required()
def export_activity_logs():
    """Export activity logs as CSV"""
    db: Session = SessionLocal()
    try:
        user = get_current_user(db)
        if not user:
            return jsonify({"error": "User not found"}), 401

        # Only admins can export logs
        if user.role != "admin":
            return jsonify({"error": "Only admins can export activity logs"}), 403

        # Get query parameters (same as get_activity_logs)
        action_filter = request.args.get("action")
        user_filter = request.args.get("user_id")
        date_from = request.args.get("date_from")
        date_to = request.args.get("date_to")

        query = db.query(ActivityLog)

        if user_filter:
            query = query.filter(ActivityLog.user_id == int(user_filter))
        if action_filter:
            query = query.filter(ActivityLog.action == action_filter)
        if date_from:
            try:
                date_from_dt = datetime.fromisoformat(date_from.replace("Z", "+00:00"))
                query = query.filter(ActivityLog.created_at >= date_from_dt)
            except:
                pass
        if date_to:
            try:
                date_to_dt = datetime.fromisoformat(date_to.replace("Z", "+00:00"))
                query = query.filter(ActivityLog.created_at <= date_to_dt)
            except:
                pass

        logs = query.order_by(ActivityLog.created_at.desc()).all()

        # Create CSV
        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow([
            "ID", "User ID", "User Email", "Action", "Resource Type", 
            "Resource ID", "Details", "IP Address", "User Agent", "Created At"
        ])

        for log in logs:
            writer.writerow([
                log.id,
                log.user_id,
                log.user_email,
                log.action,
                log.resource_type or "",
                log.resource_id or "",
                log.details or "",
                log.ip_address or "",
                log.user_agent or "",
                iso(log.created_at) if log.created_at else "",
            ])

        filename = f"activity_logs_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv"
        
        return Response(
            output.getvalue(),
            mimetype="text/csv",
            headers={"Content-Disposition": f"attachment; filename={filename}"}
        )
    except Exception as e:
        return jsonify({"error": f"Failed to export activity logs: {str(e)}"}), 500
    finally:
        db.close()

if __name__ == "__main__":
    # Get port from environment variable (for production) or use 5000 (for development)
    port = int(os.getenv("PORT", 5000))
    debug = os.getenv("FLASK_ENV") == "development"
    app.run(debug=debug, host="0.0.0.0", port=port)
