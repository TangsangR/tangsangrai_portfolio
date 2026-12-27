# Local setup & deploy notes (private)

These are personal notes for running and deploying this portfolio. The public-facing README is in `README.md`.

## Local preview

The site fetches `data.json`, so run a local server (don`t open `index.html` as `file://`):

```powershell
npx serve .
```

Then open the shown URL. Dashboard: `/dashboard.html`.

## Vercel deploy (one-time)

1. Import the repo `TangsangR/tangsangrai_portfolio` into Vercel and deploy.
2. In Vercel **Project Settings → Environment Variables**, add:
   - `DASHBOARD_PASSWORD` = strong password for `/dashboard.html`
   - `GITHUB_TOKEN` = GitHub fine-grained PAT with **Contents: Read & write** for `TangsangR/tangsangrai_portfolio`
   - `GITHUB_REPO` = `TangsangR/tangsangrai_portfolio` (optional, also configurable in dashboard)
3. Redeploy once so env vars take effect.

## Dashboard publish flow

- Public site reads `data.json`.
- Dashboard (`/dashboard.html`) edits content and calls `/api/save`.
- `/api/save` verifies `DASHBOARD_PASSWORD`, then commits updated `data.json` to GitHub using `GITHUB_TOKEN`.
- Vercel auto-redeploys after the commit.

## Local dashboard UI testing (no Vercel API)

In browser console:

```js
localStorage.setItem("PORTFOLIO_DASH_LOCAL_PW", "your-password")
```

Then log into `/dashboard.html`. (Publishing still needs the deployed Vercel API + env vars.)

## After renaming the repo

```powershell
git remote set-url origin https://github.com/TangsangR/tangsangrai_portfolio.git
git remote -v
```

Optional: disable GitHub Pages in repo settings since hosting is on Vercel.
