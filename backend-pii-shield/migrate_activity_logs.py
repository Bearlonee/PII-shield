"""
Migration script to create activity_logs table.
Run this once to create the activity logs table.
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
        # Check if table already exists
        cursor.execute("""
            SELECT name FROM sqlite_master 
            WHERE type='table' AND name='activity_logs'
        """)
        
        if cursor.fetchone():
            print("[INFO] activity_logs table already exists")
            return True
        
        # Create activity_logs table
        print("[INFO] Creating activity_logs table...")
        cursor.execute("""
            CREATE TABLE activity_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                user_email VARCHAR(255) NOT NULL,
                action VARCHAR(100) NOT NULL,
                resource_type VARCHAR(50),
                resource_id INTEGER,
                details VARCHAR(1000),
                ip_address VARCHAR(45),
                user_agent VARCHAR(500),
                created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id)
            )
        """)
        
        # Create indexes for better query performance
        cursor.execute("CREATE INDEX idx_activity_logs_user_id ON activity_logs(user_id)")
        cursor.execute("CREATE INDEX idx_activity_logs_action ON activity_logs(action)")
        cursor.execute("CREATE INDEX idx_activity_logs_created_at ON activity_logs(created_at)")
        cursor.execute("CREATE INDEX idx_activity_logs_user_email ON activity_logs(user_email)")
        
        conn.commit()
        print("[SUCCESS] activity_logs table created successfully!")
        return True
        
    except Exception as e:
        conn.rollback()
        print(f"[ERROR] Migration failed: {e}")
        return False
    finally:
        conn.close()

if __name__ == "__main__":
    print("=" * 50)
    print("Migration: Creating activity_logs table")
    print("=" * 50)
    migrate()

