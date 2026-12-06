# Royal Care Clinic — Deployment & Free Domain Guide

## 1. Deploy Backend on Render (Free HTTPS API URL)
This repository includes [`render.yaml`](./render.yaml) ready for Render:
1. Log in at https://render.com with your GitHub account.
2. Click **New + -> Blueprint** (or **New Web Service**) and select `royal-care-clinic-portal`.
3. Render automatically installs `/backend/requirements.txt` and runs `uvicorn app.main:app --host 0.0.0.0 --port $PORT`.
4. Copy your generated backend URL, e.g. `https://royal-care-clinic-portal.onrender.com`.
   - Test health check: `<your-render-url>/api/health`.
5. In Render **Environment Variables**, set `RCC_CORS_ORIGINS` to your deployed frontend URL (no trailing slash).

*(Note on Database in Cloud)*: Render free web services reset local ephemeral disk on restarts. For persistent production storage in the cloud, attach a managed MySQL 8.0 / MariaDB / TiDB Cloud instance (`DB_ENGINE=mysql`, `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_DATABASE`).

---

## 2. Deploy Frontend (GitHub Pages, Vercel, or Netlify)

### Option A: GitHub Pages (`https://chanmyae-cpu.github.io/royal-care-clinic-portal/`)
This repository automatically deploys `frontend/` via [`.github/workflows/deploy-pages.yml`](./.github/workflows/deploy-pages.yml):
1. Deploy your backend on Render first (Section 1) — active backend URL: https://royal-care-clinic-portal.onrender.com.
2. In GitHub **Settings -> Secrets and variables -> Actions -> Variables**, `VITE_API_BASE_URL` is configured to `https://royal-care-clinic-portal.onrender.com`.
3. Every push to `main` (or **Run workflow**) rebuilds and publishes https://chanmyae-cpu.github.io/royal-care-clinic-portal/.

### Option B: Vercel (includes `frontend/vercel.json`)
1. Import `royal-care-clinic-portal` at https://vercel.com/new.
2. Set **Root Directory** to `frontend`.
3. Build command: `npm run build` · Output directory: `dist`.
4. In `frontend/vercel.json`, ensure the `/api/:path*` rewrite matches `https://royal-care-clinic-portal.onrender.com/api/:path*` (or set `VITE_API_BASE_URL` in Vercel Environment Variables).
5. You immediately receive an HTTPS link such as `https://royal-care-clinic-portal.vercel.app`.

### Option C: Netlify (includes `frontend/netlify.toml`)
1. Connect `royal-care-clinic-portal` at https://app.netlify.com.
2. Set **Base directory** to `frontend`, build command `npm run build`, publish directory `dist`.
3. Confirm `/api/*` proxy target in `frontend/netlify.toml` points to your Render URL (or set `VITE_API_BASE_URL`).
4. You immediately receive an HTTPS link such as `https://royal-care-clinic-portal.netlify.app`.

---

## 3. Connect Your Local MySQL 8.0 Server
1. Ensure Windows service `MySQL80` is running (`127.0.0.1:3306`).
2. Run our secure helper script inside `backend/`:
   ```powershell
   cd backend
   .\scripts\connect_mysql.ps1
   ```
   *(This safely prompts for your MySQL password without exposing it in terminal logs, writes `backend/.env`, creates database `royal_care_clinic`, creates tables, seeds data, and verifies row counts via `scripts/verify_mysql.py`.)*

---

## 4. Free Domain & Free Subdomain Options for Your Client
Old free root-domain providers like Freenom (`.tk` / `.ml` / `.cf` / `.ga`) permanently shut down their free domain service. Today, reliable free options are:

| Option | Free Domain / Link Pattern | Best For |
| --- | --- | --- |
| **Vercel** | `https://your-clinic.vercel.app` | Fastest React SPA hosting + automatic HTTPS |
| **Netlify** | `https://your-clinic.netlify.app` | Reliable static + `/api` proxy redirects + HTTPS |
| **Cloudflare Pages** | `https://your-clinic.pages.dev` | Fast Asia edge CDN + generous free bandwidth |
| **Render** | `https://your-clinic.onrender.com` | Hosting the FastAPI Python backend API |
| **DuckDNS** | `yourclinic.duckdns.org` | Free community subdomain if self-hosting on a clinic PC/VPS |
| **FreeDNS (afraid.org)** | `yourclinic.<shared-domain>` | Free customizable community DNS subdomains |
| **GitHub Student Pack** | Free 1-year `.me` domain (via Namecheap) | Free branded root domain for 1 year (students only) |
