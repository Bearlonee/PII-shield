# PII Shield - Deployment Guide for FYP Presentation

This guide will help you deploy your PII Shield system for free using **Vercel** (Frontend) and **Render** (Backend).

## Prerequisites

1. **GitHub Account** - You'll need to push your code to GitHub
2. **Vercel Account** - Sign up at https://vercel.com (free)
3. **Render Account** - Sign up at https://render.com (free)

---

## Step 1: Push Your Code to GitHub

1. Create a new repository on GitHub
2. Push your code:
   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO_NAME.git
   git push -u origin main
   ```

---

## Step 2: Deploy Backend to Render

### 2.1 Create New Web Service

1. Go to https://dashboard.render.com
2. Click **"New +"** → **"Web Service"**
3. Connect your GitHub repository
4. Select your repository

### 2.2 Configure Backend Settings

**Basic Settings:**
- **Name**: `pii-shield-backend` (or any name you prefer)
- **Environment**: `Python 3`
- **Build Command**: `pip install -r requirements.txt && pip install gunicorn`
- **Start Command**: `gunicorn app:app`
- **Root Directory**: `backend-pii-shield`

**Environment Variables:**
Click "Add Environment Variable" and add:

```
JWT_SECRET_KEY = (Generate a random secret key - use a password generator)
MAIL_SERVER = smtp.gmail.com
MAIL_PORT = 587
MAIL_USE_TLS = true
MAIL_USERNAME = your-email@gmail.com
MAIL_PASSWORD = your-app-password
MAIL_DEFAULT_SENDER = your-email@gmail.com
FRONTEND_URL = https://your-frontend-url.vercel.app
NER_MODEL = Davlan/bert-base-multilingual-cased-ner-hrl
```

**Important Notes:**
- Replace `your-email@gmail.com` with your actual Gmail
- Replace `your-app-password` with your Gmail App Password
- You'll update `FRONTEND_URL` after deploying the frontend

### 2.3 Deploy

1. Click **"Create Web Service"**
2. Wait for deployment (5-10 minutes)
3. Copy your backend URL (e.g., `https://pii-shield-backend.onrender.com`)

---

## Step 3: Deploy Frontend to Vercel

### 3.1 Import Project

1. Go to https://vercel.com
2. Click **"Add New..."** → **"Project"**
3. Import your GitHub repository
4. Select your repository

### 3.2 Configure Frontend Settings

**Framework Preset:** Vite

**Root Directory:** `frontend-pii-shield`

**Environment Variables:**
Click "Add" and add:

```
VITE_API_BASE_URL = https://your-backend-url.onrender.com
```

Replace `your-backend-url.onrender.com` with your actual Render backend URL.

### 3.3 Deploy

1. Click **"Deploy"**
2. Wait for deployment (2-3 minutes)
3. Copy your frontend URL (e.g., `https://pii-shield.vercel.app`)

---

## Step 4: Update CORS and Environment Variables

### 4.1 Update Backend CORS

1. Go back to Render dashboard
2. Go to your backend service
3. Click **"Environment"** tab
4. Update `FRONTEND_URL` to your Vercel frontend URL
5. Click **"Save Changes"** (this will trigger a redeploy)

### 4.2 Update Frontend API URL

1. Go to Vercel dashboard
2. Go to your project
3. Click **"Settings"** → **"Environment Variables"**
4. Update `VITE_API_BASE_URL` if needed
5. Redeploy if necessary

---

## Step 5: Update Frontend API Configuration

Update `frontend-pii-shield/src/lib/api.js` to use the environment variable:

```javascript
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';
```

---

## Step 6: Test Your Deployment

1. Visit your Vercel frontend URL
2. Try registering a new account
3. Try logging in
4. Try scanning a URL

---

## Troubleshooting

### Backend Issues:

**Problem:** Backend not starting
- **Solution:** Check Render logs, ensure `gunicorn` is installed

**Problem:** Database errors
- **Solution:** Render uses ephemeral storage. Consider using a PostgreSQL database (free tier available)

**Problem:** CORS errors
- **Solution:** Ensure `FRONTEND_URL` in backend matches your Vercel URL exactly

### Frontend Issues:

**Problem:** API calls failing
- **Solution:** Check `VITE_API_BASE_URL` is set correctly in Vercel environment variables

**Problem:** Build fails
- **Solution:** Check Vercel build logs, ensure all dependencies are in `package.json`

---

## Important Notes for FYP Presentation:

1. **First deployment takes longer** (10-15 minutes) - do this before your presentation
2. **Render free tier** spins down after 15 minutes of inactivity - first request after spin-down takes ~30 seconds
3. **Keep both services running** during your presentation
4. **Test everything** before your presentation day
5. **Have backup screenshots** in case of deployment issues

---

## Quick Deployment Checklist:

- [ ] Code pushed to GitHub
- [ ] Backend deployed to Render
- [ ] Backend URL copied
- [ ] Frontend deployed to Vercel
- [ ] Frontend URL copied
- [ ] CORS updated in backend
- [ ] Environment variables set correctly
- [ ] Tested registration
- [ ] Tested login
- [ ] Tested URL scanning
- [ ] Tested on different device/network

---

## Support:

If you encounter issues:
1. Check Render logs (Backend)
2. Check Vercel logs (Frontend)
3. Check browser console for errors
4. Verify all environment variables are set

Good luck with your FYP presentation! 🎓


