"""
Migration script to add is_favorite and tags columns to scans table.
Run this once to update your database schema.
"""
import sqlite3
import os

DB_PATH = "pii_app.db"

def migrate():
    if not os.path.exists(DB_PATH):
        print(f"[ERROR] Database file {DB_PATH} not found!")
        return False
    
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    
    try:
        # Check if columns already exist
        cursor.execute("PRAGMA table_info(scans)")
        columns = [col[1] for col in cursor.fetchall()]
        
        changes_made = False
        
        # Add is_favorite column if it doesn't exist
        if "is_favorite" not in columns:
            print("[INFO] Adding is_favorite column...")
            cursor.execute("ALTER TABLE scans ADD COLUMN is_favorite INTEGER DEFAULT 0 NOT NULL")
            changes_made = True
            print("[SUCCESS] is_favorite column added")
        else:
            print("[INFO] is_favorite column already exists")
        
        # Add tags column if it doesn't exist
        if "tags" not in columns:
            print("[INFO] Adding tags column...")
            cursor.execute("ALTER TABLE scans ADD COLUMN tags VARCHAR(500)")
            changes_made = True
            print("[SUCCESS] tags column added")
        else:
            print("[INFO] tags column already exists")
        
        if changes_made:
            conn.commit()
            print("\n[SUCCESS] Migration completed successfully!")
        else:
            print("\n[INFO] No changes needed - columns already exist")
        
        return True
        
    except Exception as e:
        conn.rollback()
        print(f"[ERROR] Migration failed: {e}")
        return False
    finally:
        conn.close()

if __name__ == "__main__":
    print("=" * 50)
    print("Migration: Adding favorites and tags to scans")
    print("=" * 50)
    migrate()

