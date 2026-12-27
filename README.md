# Portfolio

Personal portfolio website for **Tangsang Rai** — a simple, fast, static site with a private dashboard for managing content.

## What’s inside

- `index.html` — public portfolio (renders from `data.json`)
- `style.css` / `app.js` — portfolio styling and rendering logic
- `data.json` — single source of truth for profile, skills, projects, and education
- `dashboard.html` / `dashboard.css` / `dashboard.js` — private dashboard UI
- `api/auth.js` / `api/save.js` — Vercel serverless functions for password auth + publishing to GitHub

## How it works

The public site loads `data.json` and renders:
- profile + social links
- skills (with Font Awesome icons)
- projects
- education

The dashboard (`/dashboard.html`) lets you edit that content and **Publish** it. Publishing calls the Vercel API, which commits the updated `data.json` to GitHub. Vercel then redeploys automatically.

## Vercel setup (Option 1: auto-publish)

1. Import this repo into Vercel and deploy.
2. In Vercel **Project Settings → Environment Variables**, add:
   - `DASHBOARD_PASSWORD` — a strong password only you know
   - `GITHUB_TOKEN` — a GitHub fine-grained PAT with **Contents: Read & write** for this repo
   - `GITHUB_REPO` — `TangsangR/tangsangrai_portfolio` (optional; also configurable in dashboard)
3. Redeploy once so env vars are available.
4. Open `/dashboard.html`, log in, edit content, and click **Publish changes**.

## Local preview

Because the site fetches `data.json`, preview it with a local server (not `file://`):

```bash
npx serve .
```

Then open the shown URL (and `/dashboard.html` for the dashboard).

## Notes

- The dashboard password and GitHub token are **never** stored in this repo.
- For local dashboard UI testing (no Vercel API), you can set a local password in the browser console:
  `localStorage.setItem("PORTFOLIO_DASH_LOCAL_PW", "your-password")`

## Built with

- HTML, CSS, vanilla JavaScript
- Font Awesome icons
- Vercel serverless functions (for the dashboard publish flow)
