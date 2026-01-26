"""
Script to create an admin account in production.
Run this in Render Shell: python create_admin.py
"""
import os
import sys
from database import SessionLocal
from models import User
from utils import hash_password

def create_admin():
    # Get admin credentials from environment or prompt
    admin_email = os.getenv("ADMIN_EMAIL", "admin@pii-shield.com")
    admin_password = os.getenv("ADMIN_PASSWORD", "admin123")
    
    print("=" * 60)
    print("Creating Admin Account")
    print("=" * 60)
    print(f"Email: {admin_email}")
    print(f"Password: {admin_password}")
    print("=" * 60)
    
    db = SessionLocal()
    try:
        # Check if admin already exists
        existing = db.query(User).filter(User.email == admin_email.lower()).first()
        if existing:
            print(f"\n❌ Admin account with email '{admin_email}' already exists!")
            print(f"   User ID: {existing.id}")
            print(f"   Role: {existing.role}")
            
            # Ask if they want to update password
            response = input("\nDo you want to update the password? (y/n): ").strip().lower()
            if response == 'y':
                existing.password_hash = hash_password(admin_password)
                existing.role = "admin"
                db.commit()
                print("✅ Admin password updated successfully!")
            else:
                print("❌ Cancelled. No changes made.")
            return
        
        # Create new admin user
        admin_user = User(
            email=admin_email.lower(),
            password_hash=hash_password(admin_password),
            role="admin"
        )
        db.add(admin_user)
        db.commit()
        db.refresh(admin_user)
        
        print(f"\n✅ Admin account created successfully!")
        print(f"   User ID: {admin_user.id}")
        print(f"   Email: {admin_user.email}")
        print(f"   Role: {admin_user.role}")
        print("\n⚠️  IMPORTANT: Change the password after first login!")
        print("=" * 60)
        
    except Exception as e:
        print(f"\n❌ Error creating admin account: {e}")
        db.rollback()
        sys.exit(1)
    finally:
        db.close()

if __name__ == "__main__":
    create_admin()

