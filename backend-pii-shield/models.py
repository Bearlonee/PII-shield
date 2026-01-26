from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from sqlalchemy.types import JSON

from database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(50), default="user", nullable=False)

    # Password reset fields (for Forgot/Reset Password)
    reset_token_hash = Column(String(64), nullable=True)
    reset_token_expiry = Column(DateTime, nullable=True)

    scans = relationship("Scan", back_populates="user", cascade="all, delete-orphan")


class Scan(Base):
    __tablename__ = "scans"

    id = Column(Integer, primary_key=True, index=True)
    url = Column(String(2048), nullable=False)
    risk_score = Column(Float, default=0.0)

    # store findings as JSON list
    findings = Column(JSON, default=list)

    created_at = Column(DateTime(timezone=True), server_default=func.now())

    # Quick Wins features
    is_favorite = Column(Integer, default=0, nullable=False)  # 0 = false, 1 = true
    tags = Column(String(500), nullable=True)  # Comma-separated tags

    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    user = relationship("User", back_populates="scans")


class ActivityLog(Base):
    __tablename__ = "activity_logs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    user_email = Column(String(255), nullable=False)  # Store email for historical reference
    action = Column(String(100), nullable=False)  # e.g., "login", "scan", "delete_scan", "update_profile"
    resource_type = Column(String(50), nullable=True)  # e.g., "scan", "user", "profile"
    resource_id = Column(Integer, nullable=True)  # ID of the affected resource
    details = Column(String(1000), nullable=True)  # Additional details (JSON string or text)
    ip_address = Column(String(45), nullable=True)  # IPv4 or IPv6
    user_agent = Column(String(500), nullable=True)  # Browser/client info
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
