# Create Admin Account in Production

## Method 1: Using Render Shell (Recommended)

### Step 1: Open Render Shell
1. Go to [Render Dashboard](https://dashboard.render.com)
2. Click on your `pii-shield-backend` service
3. Click **"Shell"** in the left sidebar
4. Click **"Connect"** to open a shell session

### Step 2: Run the Admin Creation Script
In the Render Shell, run:

```bash
cd backend-pii-shield
python create_admin.py
```

### Step 3: Follow the Prompts
- The script will create an admin account with:
  - **Email**: `admin@pii-shield.com`
  - **Password**: `admin123`
- If the account already exists, it will ask if you want to update the password

### Step 4: Login
1. Go to your frontend: https://pii-shield-zeta.vercel.app
2. Login with:
   - **Email**: `admin@pii-shield.com`
   - **Password**: `admin123`
3. **Important**: Change the password after first login!

---

## Method 2: Using Environment Variables (Custom Credentials)

If you want to use custom email/password:

1. Go to Render → Your backend service → **Environment** tab
2. Add environment variables:
   - `ADMIN_EMAIL` = `your-admin-email@example.com`
   - `ADMIN_PASSWORD` = `your-secure-password`
3. Then run the script in Render Shell:
   ```bash
   python create_admin.py
   ```

---

## Method 3: Direct Python Command (Quick)

If you just want to create an admin quickly, run this in Render Shell:

```python
python -c "
from database import SessionLocal
from models import User
from utils import hash_password

db = SessionLocal()
email = 'admin@pii-shield.com'
password = 'admin123'

# Check if exists
existing = db.query(User).filter(User.email == email).first()
if existing:
    existing.password_hash = hash_password(password)
    existing.role = 'admin'
    print('✅ Admin password updated')
else:
    admin = User(email=email, password_hash=hash_password(password), role='admin')
    db.add(admin)
    print('✅ Admin account created')

db.commit()
db.close()
print('Done! Login with:', email, '/', password)
"
```

---

## Troubleshooting

### "Module not found" error
Make sure you're in the correct directory:
```bash
cd backend-pii-shield
python create_admin.py
```

### "Database locked" error
Wait a moment and try again. The database might be in use.

### Script not found
Make sure you've pushed the `create_admin.py` file to GitHub and it's in your repository.

---

## Security Notes

⚠️ **Important Security Reminders:**
1. Change the default password immediately after first login
2. Use a strong password for production
3. Don't share admin credentials
4. Consider removing this script after creating the admin account

---

## After Creating Admin

Once you have an admin account:
1. Login to your frontend
2. You should see the "Admin Dashboard" option in the menu
3. You can manage users, view activity logs, etc.
4. **Change your password** in the Profile page!

