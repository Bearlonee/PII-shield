"""
Activity Logger - Track user actions for audit trail
"""
from sqlalchemy.orm import Session
from models import ActivityLog
from datetime import datetime, timezone


def log_activity(
    db: Session,
    user_id: int,
    user_email: str,
    action: str,
    resource_type: str = None,
    resource_id: int = None,
    details: str = None,
    ip_address: str = None,
    user_agent: str = None,
    client_timestamp: str = None,
):
    """
    Log a user activity to the audit trail.
    
    Args:
        db: Database session
        user_id: ID of the user performing the action
        user_email: Email of the user (stored for historical reference)
        action: Action type (e.g., "login", "scan", "delete_scan", "update_profile")
        resource_type: Type of resource affected (e.g., "scan", "user", "profile")
        resource_id: ID of the affected resource
        details: Additional details (JSON string or text)
        ip_address: IP address of the user
        user_agent: User agent string
        client_timestamp: ISO timestamp string from client (user's local time as UTC)
    """
    try:
        # Parse client timestamp if provided, otherwise use server time
        if client_timestamp:
            try:
                # Parse ISO string from client (assumed to be in UTC)
                client_dt = datetime.fromisoformat(client_timestamp.replace('Z', '+00:00'))
                # Convert to naive datetime for SQLite (store as UTC)
                created_at = client_dt.astimezone(timezone.utc).replace(tzinfo=None)
            except Exception as e:
                print(f"[ACTIVITY LOG] Failed to parse client timestamp: {e}, using server time")
                created_at = None
        else:
            created_at = None
        
        log_entry = ActivityLog(
            user_id=user_id,
            user_email=user_email,
            action=action,
            resource_type=resource_type,
            resource_id=resource_id,
            details=details,
            ip_address=ip_address,
            user_agent=user_agent,
        )
        
        # Override created_at if client timestamp was provided
        if created_at:
            log_entry.created_at = created_at
        
        db.add(log_entry)
        db.commit()
    except Exception as e:
        # Don't fail the main operation if logging fails
        db.rollback()
        print(f"[ACTIVITY LOG] Failed to log activity: {e}")


def get_client_ip(request):
    """Extract client IP address from Flask request"""
    if request.headers.get("X-Forwarded-For"):
        # If behind a proxy, get the first IP
        return request.headers.get("X-Forwarded-For").split(",")[0].strip()
    return request.remote_addr or "unknown"


def get_user_agent(request):
    """Extract user agent from Flask request"""
    return request.headers.get("User-Agent", "unknown")[:500]  # Limit length


def get_client_timestamp(request):
    """Extract client timestamp from request header"""
    return request.headers.get("X-Client-Timestamp")

