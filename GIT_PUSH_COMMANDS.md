# Git Commands to Push Your Code to GitHub

After installing Git, open a terminal in your project folder and run these commands:

## Step 1: Initialize Git (if not already done)
```bash
git init
```

## Step 2: Add all files
```bash
git add .
```

## Step 3: Make your first commit
```bash
git commit -m "Initial commit - PII Shield FYP project"
```

## Step 4: Set the main branch
```bash
git branch -M main
```

## Step 5: Add your GitHub repository as remote
```bash
git remote add origin https://github.com/Bearlonee/PII-Shield.git
```

## Step 6: Push to GitHub
```bash
git push -u origin main
```

## If you get authentication errors:

You may need to authenticate. GitHub now uses Personal Access Tokens instead of passwords.

1. Go to: https://github.com/settings/tokens
2. Click "Generate new token" → "Generate new token (classic)"
3. Give it a name (e.g., "PII-Shield")
4. Select scopes: Check "repo" (this gives full repository access)
5. Click "Generate token"
6. Copy the token (you won't see it again!)
7. When Git asks for password, paste the token instead

---

## Quick Alternative: Use GitHub Desktop

If Git commands are too complicated, use GitHub Desktop:
1. Download: https://desktop.github.com/
2. Install and sign in
3. Click "File" → "Add Local Repository"
4. Select your `Final-Coding` folder
5. Click "Publish repository"

This is much easier and does everything automatically!


