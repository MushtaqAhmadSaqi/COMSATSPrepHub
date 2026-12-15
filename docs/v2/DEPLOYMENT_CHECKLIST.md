# Deployment Checklist — COMSATSPrepHub v2.0

Use this checklist before promoting the v2.0 branch to Vercel preview or production.

## 1. Pre-Deployment Code & Security Checks

Run in an environment with network access to `registry.npmjs.org`:

```sh
npm ci --no-audit --no-fund
npm run lint
npm test
npm run test:security
npx vitest run
npm run audit:deps
npm run build
git diff --check
```

- [ ] Confirm `npm run audit:deps` reports zero high/critical production vulnerabilities (blocked offline in sandbox; must run online before release).
- [ ] Confirm Entry CSS gzip is `<= 14.0 kB` and HTML-linked 5-file shell gzip total is `<= 205.0 kB`.
- [ ] Confirm zero secrets or `.env` files are staged (`git status`).

## 2. Vercel Environment Variables

Verify Vercel Project Settings → Environment Variables (`Preview` and `Production`):

### Public browser variables (`VITE_*` — safe in client bundle, protected by RLS)
- [ ] `VITE_SUPABASE_URL`
- [ ] `VITE_SUPABASE_ANON_KEY`
- [ ] `VITE_ADMIN_EMAILS` *(optional comma-separated admin list)*
- [ ] `VITE_GA_MEASUREMENT_ID` *(optional consent-gated Google Analytics ID)*

### Server-only secrets (used only by `/api/generate-quiz` and `/api/analyze-screenshot`)
- [ ] `SUPABASE_URL` *(or falls back to `VITE_SUPABASE_URL`)*
- [ ] `SUPABASE_SERVICE_ROLE_KEY`
- [ ] `UPSTASH_REDIS_REST_URL`
- [ ] `UPSTASH_REDIS_REST_TOKEN`
- [ ] `GEMINI_API_KEY` *(plus optional `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `APP_URL`/`VITE_APP_URL`)*

## 3. Supabase Database Migrations & Security Headers

- [ ] Apply migrations in `supabase/migrations/` in timestamp order in the target Supabase project SQL Editor (confirm RLS policies are enabled on `past_papers`, `questions`, `student_activity`, and submissions/reports).
- [ ] Confirm `vercel.json` is intact (`rewrites`, `Cache-Control: public, max-age=31536000, immutable` on `/assets/*`, `public, max-age=0, must-revalidate` on `/sw.js`, `no-store` on `/api/*`, and CSP/HSTS/XFO/Referrer/Permissions headers on `/(.*)`).

## 4. Preview Deployment & Credentialed Post-Deploy Smoke Checks

Deploy to a Vercel **Preview URL** first (do not promote straight to Production until checks below pass):

- [ ] **HTTP headers & PWA**: Verify `/` returns `200`, `/sw.js` returns `must-revalidate`, `/theme-init.js` loads before paint, and `/#gpa` / `/#subjects` cold deep links resolve without `404`.
- [ ] **Live Supabase Auth & RLS**: Sign up / sign in with test student credentials, test password recovery redirect to `#account`, sign out, and confirm `#admin-paste` / `#admin-generate` reject non-admin users while allowing authorized admins.
- [ ] **Live AI Quiz & Quota Limits**: Signed-in user generates an AI quiz via `/api/generate-quiz` and verifies HTTP `200`, rate-limit headers/quotas, and curated fallback when logged out (`401`).
- [ ] **Live CUOnline OCR Scan**: Upload a PNG/JPEG screenshot in `#gpa`, verify `/api/analyze-screenshot` extracts marks into the confirmation panel without overwriting existing courses, and verify invalid/oversized files reject cleanly.
- [ ] **Lighthouse & Safari/Mobile Check**: Run Lighthouse (Mobile + Desktop) against the preview URL (confirm Accessibility `>= 95`, CLS `<= 0.1`, LCP `<= 2.5 s`) and verify touch scrolling/Zoom on a physical phone + macOS/iOS Safari.

## 5. Rollback Strategy

If any post-deploy regression appears in production:

1. **Instant Dashboard Rollback (fastest, < 30 seconds)**: In Vercel Dashboard → Deployments, select the prior known-good Production deployment (pre-v2.0) and choose **Instant Rollback**.
2. **Service Worker Cache Recovery**: Note that `public/sw.js` uses Network-First for HTML navigation (`/`) and caches `/index.html` cleanly, while Vercel serves `/sw.js` with `max-age=0, must-revalidate`. If rolling back an older SW version, bump `CACHE_NAME` in `public/sw.js` if asset names collide (hashed Vite filenames prevent stale JS/CSS collisions).
3. **Git Revert (source rollback)**: `git revert <release-commit-range>` cleanly restores application source; no breaking Supabase schema drops were introduced in Phases 1–10.
