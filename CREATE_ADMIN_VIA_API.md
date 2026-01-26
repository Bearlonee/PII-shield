# Create Admin Account via API (No Shell Required)

Since you don't have Shell access on Render free tier, use this HTTP endpoint to create an admin account.

## Step 1: Set Admin Secret in Render

1. Go to [Render Dashboard](https://dashboard.render.com)
2. Click your `pii-shield-backend` service
3. Click **"Environment"** tab (left sidebar)
4. Click **"Add Environment Variable"**
5. Add:
   - **Key**: `ADMIN_SECRET`
   - **Value**: `your-secret-password-here` (use a strong random password)
6. Click **"Save Changes"**
7. Wait for redeploy (2-3 minutes)

## Step 2: Create Admin Account

After redeploy, you can create an admin account in two ways:

### Method A: Using Browser/Postman

Visit this URL in your browser (replace `YOUR_SECRET` and `YOUR_BACKEND_URL`):

```
https://pii-shield-backend.onrender.com/api/create-admin
```

But you need to send a POST request with JSON. Use one of these methods:

### Method B: Using curl (Command Line)

Open your terminal and run:

```bash
curl -X POST https://pii-shield-backend.onrender.com/api/create-admin \
  -H "Content-Type: application/json" \
  -H "X-Admin-Secret: your-secret-password-here" \
  -d '{
    "email": "admin@pii-shield.com",
    "password": "admin123"
  }'
```

Replace `your-secret-password-here` with the secret you set in Step 1.

### Method C: Using Online Tool

1. Go to [Postman](https://www.postman.com) or [HTTPie](https://httpie.io/app)
2. Create a POST request to: `https://pii-shield-backend.onrender.com/api/create-admin`
3. Add header:
   - Key: `X-Admin-Secret`
   - Value: `your-secret-password-here`
4. Add JSON body:
   ```json
   {
     "email": "admin@pii-shield.com",
     "password": "admin123"
   }
   ```
5. Send the request

### Method D: Using JavaScript (Browser Console)

1. Visit your frontend: https://pii-shield-zeta.vercel.app
2. Press F12 to open console
3. Paste and run this (replace `YOUR_SECRET`):

```javascript
fetch('https://pii-shield-backend.onrender.com/api/create-admin', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-Admin-Secret': 'your-secret-password-here'
  },
  body: JSON.stringify({
    email: 'admin@pii-shield.com',
    password: 'admin123'
  })
})
.then(r => r.json())
.then(data => console.log('✅ Success:', data))
.catch(err => console.error('❌ Error:', err));
```

## Step 3: Verify Admin Created

You should see a response like:

```json
{
  "message": "Admin account created successfully",
  "email": "admin@pii-shield.com",
  "role": "admin",
  "id": 1,
  "warning": "⚠️ Change the password after first login!"
}
```

## Step 4: Login

1. Go to: https://pii-shield-zeta.vercel.app
2. Login with:
   - **Email**: `admin@pii-shield.com`
   - **Password**: `admin123`
3. **Important**: Change password after first login!

## Step 5: Security (Optional but Recommended)

After creating your admin account, you can:

1. **Remove the endpoint** (edit `app.py` and remove the `/api/create-admin` route)
2. **Or** set `ADMIN_SECRET` to empty string in Render (disables the endpoint)
3. **Or** keep it but use a very strong secret

---

## Troubleshooting

### "Unauthorized" error
- Make sure `ADMIN_SECRET` is set in Render environment variables
- Make sure you're sending the correct secret in the `X-Admin-Secret` header
- Wait for redeploy after setting the environment variable

### "Email already exists"
- The account already exists. The endpoint will update it to admin if you call it again.

### Connection timeout
- Render free tier may take ~30 seconds to wake up
- Wait and try again

---

## Quick Copy-Paste Commands

**For Windows PowerShell:**
```powershell
$body = @{
    email = "admin@pii-shield.com"
    password = "admin123"
} | ConvertTo-Json

Invoke-RestMethod -Uri "https://pii-shield-backend.onrender.com/api/create-admin" `
  -Method POST `
  -Headers @{"X-Admin-Secret"="your-secret-password-here"; "Content-Type"="application/json"} `
  -Body $body
```

**For Linux/Mac:**
```bash
curl -X POST https://pii-shield-backend.onrender.com/api/create-admin \
  -H "Content-Type: application/json" \
  -H "X-Admin-Secret: your-secret-password-here" \
  -d '{"email":"admin@pii-shield.com","password":"admin123"}'
```

---

**Remember**: Replace `your-secret-password-here` with the actual secret you set in Render!

