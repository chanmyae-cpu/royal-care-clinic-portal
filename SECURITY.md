# Security Policy & Repository Hardening

## Application Security Architecture
- **Authentication**: PBKDF2-HMAC-SHA256 salted password hashes, HMAC-SHA256 bearer tokens with unique `jti` server revocation on logout, and 5-attempt 15-minute progressive brute-force lockout.
- **Role-Based Access Control (RBAC)**: Strict server-side isolation across `PATIENT`, `DOCTOR`, `STAFF`, and `ADMIN`. Public registration is locked strictly to `PATIENT`.
- **Patient Privacy (`PT-XXXX`)**: Patient legal names stay private to the owning patient; doctors, reception staff, and audit logs use non-sequential `PT-XXXX` IDs and `RCC-XXXX` booking references.
- **Flood & Injection Defense**: Sliding-window per-IP rate limiting (`120/min` API, `10/min` auth, `15/min` bookings), `64 KB` body cap (`HTTP 413`), parameterized SQL queries, and angle-bracket sanitization.

## Protecting Your GitHub Repository & Production Deployment
1. **Enable Two-Factor Authentication (2FA)** on your GitHub account (`github.com/settings/security`).
2. **Protect `main` Branch** (`Settings -> Branches -> Add branch ruleset`):
   - Require pull request reviews or restrict direct pushes to repository owner only.
   - Block force pushes (`git push --force`) and branch deletions.
3. **Enable GitHub Security Alerts** (`Settings -> Code security`):
   - Keep **Dependabot alerts** and **Dependabot security updates** enabled (configured via `.github/dependabot.yml`).
   - Enable **Secret scanning** and **Push protection** so accidental API keys or `.env` files can never be pushed.
4. **Private vs Public Access for Clients**:
   - Never commit `backend/.env`, `*.db`, or real patient records to Git (all are blocked in `.gitignore`).
   - If you do not want the public internet viewing your source code, switch the repository visibility to **Private** (`Settings -> Danger Zone -> Change visibility`) and add your client solely as a Read collaborator, while sharing the **live hosted Vercel/Netlify/Render URL** publicly.
5. **Production Environment Variables (Before Real Patients)**:
   - Set `RCC_ENV=production`
   - Set `RCC_ALLOW_DEMO_LOGIN=false`
   - Set a 64-character random `RCC_AUTH_SECRET`
   - Rotate seeded credentials (`admin@royalcare.mm`, `reception@royalcare.mm`, `kyawzin@royalcare.mm`) immediately after deployment.
