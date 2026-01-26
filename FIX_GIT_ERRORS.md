# Fix Git Errors - Step by Step

You're getting these errors because:
1. Git doesn't know your identity (name and email)
2. The remote origin already exists
3. You need to add ALL files, not just README.md

## Fix Steps:

### Step 1: Configure Git Identity
Run these commands in your terminal (the same one where you got the errors):

```bash
git config --global user.name "Bearlonee"
git config --global user.email "wanfaris104@gmail.com"
```

### Step 2: Remove and Re-add Remote (if needed)
If remote already exists, remove it first:

```bash
git remote remove origin
git remote add origin https://github.com/Bearlonee/PII-Shield.git
```

### Step 3: Add ALL Files (Not Just README.md)
You need to add all your project files:

```bash
git add .
```

This adds everything in your project folder.

### Step 4: Make a New Commit
```bash
git commit -m "Initial commit - PII Shield FYP project"
```

### Step 5: Push to GitHub
```bash
git push -u origin main
```

---

## If Git Still Not Recognized:

**Option A: Restart Your Terminal**
1. Close your current terminal/VS Code
2. Reopen it
3. Try the commands again

**Option B: Use GitHub Desktop Instead**
1. Open GitHub Desktop
2. Click "File" → "Add Local Repository"
3. Browse to: `C:\Users\user\OneDrive - Original\Documents\coding\Final-Coding`
4. Click "Add"
5. You'll see all your files
6. At bottom left, type commit message: "Initial commit - PII Shield FYP project"
7. Click "Commit to main"
8. Click "Publish repository" (top right)
9. Select "PII-Shield" repository
10. Click "Publish Repository"

**Option C: Install Git Separately**
1. Download: https://git-scm.com/download/win
2. Install with default settings
3. **Important**: During installation, select "Git from the command line and also from 3rd-party software"
4. Restart your terminal after installation

---

## Complete Command Sequence (Copy & Paste):

```bash
# Configure Git
git config --global user.name "Bearlonee"
git config --global user.email "wanfaris104@gmail.com"

# Fix remote (if needed)
git remote remove origin
git remote add origin https://github.com/Bearlonee/PII-Shield.git

# Add all files
git add .

# Commit
git commit -m "Initial commit - PII Shield FYP project"

# Push
git push -u origin main
```

---

## If You Get Authentication Error:

When you run `git push`, it might ask for username and password:
- **Username**: Bearlonee
- **Password**: Use a **Personal Access Token** (not your GitHub password)

To create a token:
1. Go to: https://github.com/settings/tokens
2. Click "Generate new token" → "Generate new token (classic)"
3. Name: "PII-Shield"
4. Check "repo" scope
5. Click "Generate token"
6. Copy the token
7. Use this token as your password when Git asks

---

**Easiest Solution**: Use GitHub Desktop - it handles all of this automatically!


