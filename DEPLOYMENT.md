The production readiness audit is complete and all tests have passed.

Now prepare the project for GitHub deployment.

1. Check git status.
2. Review all modified and newly created files.
3. Verify that .env and all secret files are excluded from Git.
4. Verify .gitignore.
5. Do not include node_modules, dist, dist-server, or secret credentials.
6. Stage all required application source files and configuration files.
7. Create a commit with the message:

"Prepare Folder HUB for Vercel production deployment"

8. Push the changes to the currently configured GitHub repository and current branch.

Do not modify application functionality or UI.

If GitHub authentication or permission is required, ask me before proceeding.


# Deployment Guide — Academic Resource Hub (Vercel + Supabase)

This guide covers deploying **Academic Resource Hub** to **Vercel** with **Supabase** (PostgreSQL + Storage).

---

## 1. Architecture Overview

- **Frontend**: React + Vite + TypeScript + Tailwind CSS, built to `dist/`.
- **Backend**: Express API exported as a Vercel Serverless Function at `api/index.ts` (wrapping `server/app.ts`).
- **Large File Handling (> 4 MB)**: Vercel Serverless Functions have a 4.5 MB request/response payload limit.
  - Files `<= 4 MB` upload/download through `/api/files/upload` and `/api/files/:id/download`.
  - Files `> 4 MB` (up to `50 MB`) automatically use `/api/files/upload-url` + direct signed upload to Supabase Storage + `/api/files/upload-complete`, and `/api/files/:id/download` redirects to a short-lived Supabase signed download URL preserving the original filename.
- **Routing (`vercel.json`)**:
  - `/api/(.*)` routes to `/api` (the Express serverless function).
  - All other non-static routes fall back to `/index.html` for client-side SPA navigation.

---

## 2. Supabase Configuration

1. Ensure `supabase/migrations/001_initial_schema.sql` has been executed in the Supabase **SQL Editor**.
2. Verify the following tables exist:
   - `departments` (6 seeded departments)
   - `folders`
   - `files`
   - `starred_items`
   - `trash_items`
3. Verify the `academic-resources` Storage bucket exists with `public = true` and `50 MB` file size limit.
4. Keep Row Level Security (RLS) enabled: `anon` has read-only `SELECT` access to active/approved rows, while all mutations go through `/api/*` using `SUPABASE_SERVICE_ROLE_KEY`.

---

## 3. Environment Variables (Vercel Dashboard)

In **Vercel Dashboard → Project Settings → Environment Variables**, configure the following for **Production**, **Preview**, and **Development**:

| Variable | Scope | Exposure | Description |
| --- | --- | --- | --- |
| `VITE_SUPABASE_URL` | Frontend | Public | Base Supabase project URL (`https://<project-id>.supabase.co`) |
| `VITE_SUPABASE_ANON_KEY` | Frontend | Public | Supabase `anon` public key |
| `SUPABASE_URL` | Backend (`api/`) | Server-only | Base Supabase project URL (`https://<project-id>.supabase.co`) |
| `SUPABASE_SERVICE_ROLE_KEY` | Backend (`api/`) | **Secret** | Supabase `service_role` key (NEVER prefix with `VITE_`) |
| `SUPABASE_STORAGE_BUCKET` | Backend (`api/`) | Server-only | `academic-resources` |
| `CONTRIBUTION_ACCESS_KEY` | Backend (`api/`) | **Secret** | Optional key required for uploads & destructive actions (`X-Hub-Token`) |
| `CLIENT_ORIGIN` | Backend (`api/`) | Server-only | Optional custom domain origin (e.g., `https://hub.example.com`) |

> **Important**: Never commit `.env` or `folder.env` to Git, and never prefix `SUPABASE_SERVICE_ROLE_KEY` or `CONTRIBUTION_ACCESS_KEY` with `VITE_`.

---

## 4. Build & Deploy on Vercel

1. Import your GitHub repository in **Vercel Dashboard → Add New Project**.
2. Vercel auto-detects `vercel.json`:
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
3. Add the environment variables from Section 3.
4. Click **Deploy**.

---

## 5. Local Verification Commands

```bash
# 1. Install dependencies
npm install

# 2. TypeScript validation
npm run lint

# 3. Frontend production build (generates dist/)
npm run build

# 4. Backend TypeScript build (generates dist-server/)
npm run build:server

# 5. Verify Supabase tables & Storage bucket
npm run verify:supabase

# 6. Run locally (frontend + backend)
npm run dev
```

---

## 6. Troubleshooting

- **`401 INVALID_CONTRIBUTION_KEY` on uploads/folder creation**:
  `CONTRIBUTION_ACCESS_KEY` is set on the server. Enter the key in the **Contributor Access Key** banner at the top of the dashboard to unlock write actions in your browser.
- **`503 SUPABASE_NOT_CONFIGURED`**:
  Check that `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are set in Vercel Environment Variables and redeploy.
- **`Invalid path specified in request URL`**:
  Ensure `SUPABASE_URL` is the base origin (`https://<id>.supabase.co`, without `/rest/v1/`) and `SUPABASE_STORAGE_BUCKET` has no spaces (`academic-resources`).
- **CORS error on custom domain**:
  Add your custom domain (e.g., `https://resources.mycollege.edu`) to `CLIENT_ORIGIN` in Vercel Environment Variables.
