"""
Database migration script to add missing columns to users table
Run this once to update your database schema
"""
import sqlite3
import os

# Get database path
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE_DIR, "pii_app.db")

def migrate_database():
    """Add reset_token_hash and reset_token_expiry columns if they don't exist"""
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    
    try:
        # Check if columns exist
        cursor.execute("PRAGMA table_info(users)")
        columns = [row[1] for row in cursor.fetchall()]
        
        print("Current columns in users table:", columns)
        
        # Add reset_token_hash if it doesn't exist
        if 'reset_token_hash' not in columns:
            print("Adding reset_token_hash column...")
            cursor.execute("""
                ALTER TABLE users 
                ADD COLUMN reset_token_hash VARCHAR(64)
            """)
            print("[OK] Added reset_token_hash column")
        else:
            print("[OK] reset_token_hash column already exists")
        
        # Add reset_token_expiry if it doesn't exist
        if 'reset_token_expiry' not in columns:
            print("Adding reset_token_expiry column...")
            cursor.execute("""
                ALTER TABLE users 
                ADD COLUMN reset_token_expiry DATETIME
            """)
            print("[OK] Added reset_token_expiry column")
        else:
            print("[OK] reset_token_expiry column already exists")
        
        conn.commit()
        print("\n[SUCCESS] Database migration completed successfully!")
        
        # Verify
        cursor.execute("PRAGMA table_info(users)")
        columns = [row[1] for row in cursor.fetchall()]
        print("\nUpdated columns in users table:", columns)
        
    except Exception as e:
        conn.rollback()
        print(f"[ERROR] Error during migration: {str(e)}")
        raise
    finally:
        conn.close()

if __name__ == "__main__":
    if not os.path.exists(DB_PATH):
        print(f"[ERROR] Database file not found at: {DB_PATH}")
        print("   The database will be created automatically when you run the app.")
    else:
        print(f"Migrating database at: {DB_PATH}\n")
        migrate_database()

