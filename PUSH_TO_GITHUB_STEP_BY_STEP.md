# 🚀 Push Your PII Shield Code to GitHub - Step by Step Guide

## Method 1: Using GitHub Desktop (EASIEST - Recommended)

### Step 1: Open GitHub Desktop
- Launch GitHub Desktop from your Start menu or desktop shortcut
- If you haven't signed in yet, sign in with your GitHub account (username: Bearlonee)

### Step 2: Add Your Local Repository
1. Click **"File"** in the top menu
2. Click **"Add Local Repository"**
3. Click **"Choose..."** button
4. Navigate to: `C:\Users\user\OneDrive - Original\Documents\coding\Final-Coding`
5. Click **"Select Folder"** or **"Add"**

### Step 3: Review Your Files
- You should see all your project files listed in the left panel
- Files that will be committed are shown
- Files ignored by `.gitignore` (like `node_modules`, `venv`, `.env`) won't appear (this is correct!)

### Step 4: Make Your First Commit
1. At the bottom left, you'll see a text box labeled **"Summary"**
2. Type: `Initial commit - PII Shield FYP project`
3. (Optional) Add a description in the larger box below
4. Click **"Commit to main"** button

### Step 5: Publish to GitHub
1. After committing, you'll see a button at the top that says **"Publish repository"** or **"Push origin"**
2. Click **"Publish repository"**
3. A dialog will appear:
   - **Repository name**: Should show `PII-Shield` (or type it if it's different)
   - **Description**: `PII website detection` (optional)
   - **Keep this code private**: Leave unchecked (for public repository)
4. Click **"Publish Repository"**

### Step 6: Wait for Upload
- You'll see a progress indicator
- This may take a few minutes depending on your internet speed
- Don't close GitHub Desktop during this process

### Step 7: Verify Success
- Once complete, you'll see a success message
- Click **"View on GitHub"** or visit: https://github.com/Bearlonee/PII-Shield
- You should see all your files there!

---

## Method 2: Using Command Line (If Git is Installed)

### Prerequisites:
1. Make sure Git is installed: https://git-scm.com/download/win
2. Restart your terminal/VS Code after installing Git

### Step 1: Open Terminal in Your Project Folder
- Open VS Code or PowerShell
- Navigate to: `C:\Users\user\OneDrive - Original\Documents\coding\Final-Coding`

### Step 2: Configure Git (First Time Only)
```bash
git config --global user.name "Bearlonee"
git config --global user.email "wanfaris104@gmail.com"
```

### Step 3: Initialize Git Repository
```bash
git init
```

### Step 4: Add All Files
```bash
git add .
```

### Step 5: Make First Commit
```bash
git commit -m "Initial commit - PII Shield FYP project"
```

### Step 6: Set Main Branch
```bash
git branch -M main
```

### Step 7: Add Remote Repository
```bash
git remote add origin https://github.com/Bearlonee/PII-Shield.git
```

### Step 8: Push to GitHub
```bash
git push -u origin main
```

**Note**: If it asks for authentication:
- **Username**: Bearlonee
- **Password**: Use a Personal Access Token (not your GitHub password)
  - Create one at: https://github.com/settings/tokens
  - Click "Generate new token (classic)"
  - Check "repo" scope
  - Copy the token and use it as password

---

## ✅ What Should Be Uploaded:

✅ **Will be uploaded:**
- All source code files (`.py`, `.jsx`, `.js`, `.css`, etc.)
- Configuration files (`package.json`, `requirements.txt`, etc.)
- Documentation files (`.md` files)
- Deployment files (`Procfile`, `vercel.json`, `render.yaml`, etc.)

❌ **Will NOT be uploaded** (protected by `.gitignore`):
- `node_modules/` folders
- `venv/` or `.venv/` folders
- `.env` files (contains sensitive passwords)
- `*.db` or `*.sqlite` files (database files)
- `__pycache__/` folders
- `.zip` files

---

## 🔍 Troubleshooting

### Problem: "Repository already exists"
**Solution**: In GitHub Desktop, click "Repository" → "Push origin" instead of "Publish repository"

### Problem: "Authentication failed"
**Solution**: 
1. Go to GitHub Settings → Developer settings → Personal access tokens
2. Generate a new token with "repo" scope
3. Use the token as your password

### Problem: "Git not found"
**Solution**: 
1. Install Git from: https://git-scm.com/download/win
2. During installation, select "Git from the command line and also from 3rd-party software"
3. Restart your terminal/VS Code

### Problem: Files not showing in GitHub Desktop
**Solution**: Make sure you selected the correct folder (`Final-Coding`, not a subfolder)

---

## 🎯 Recommended: Use GitHub Desktop

**GitHub Desktop is the easiest method** - it handles everything automatically and you don't need to remember commands!

---

## 📝 After Pushing to GitHub

Once your code is on GitHub, you can:
1. ✅ Share the repository link with your lecturer
2. ✅ Deploy to Render (backend) and Vercel (frontend) - see `DEPLOYMENT_GUIDE.md`
3. ✅ Continue development and push updates easily

---

**Need help?** If you encounter any issues, let me know what error message you see!

