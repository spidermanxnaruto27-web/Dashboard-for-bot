# NEVER MORE — Dashboard (Vercel Frontend + API Proxy)

Upload **only the contents of this `vercel-dashboard` folder** to a GitHub repository, then deploy it to **Vercel**.

## Why this works over HTTPS without errors
Vercel runs `https://...`, while KataBump exposes `http://IP:PORT`. Calling HTTP directly from an HTTPS browser page triggers browser **Mixed Content** blocks.  
The included Serverless Function at `api/proxy.js` forwards all `/api/*` and `/health` calls server-side from Vercel to your KataBump bot cleanly (including cookies and `DASHBOARD_KEY` login).

## Setup Order
1. **GitHub:** Create a new repo on GitHub and upload everything inside `deploy/vercel-dashboard/` (`api/`, `public/`, `package.json`, `vercel.json`, `.gitignore`).
2. **Vercel:** Import that GitHub repository in Vercel (**Framework Preset: Other** -> Deploy).
3. **KataBump:** Upload `deploy/katabump-bot/` (or `deploy/katabump-bot.zip`) to KataBump, add your `DASHBOARD_KEY` in `.env` or environment variables, and start the bot. Check the KataBump **Network** tab for your IP/Host + Port (e.g. `node1.katabump.com:25123`).
4. **Link Vercel -> KataBump:**
   - In Vercel open **Project Settings -> Environment Variables**.
   - Add **`BOT_API_URL`** = `http://YOUR_KATABUMP_HOST:PORT` (no trailing slash).
   - Go to **Deployments -> Redeploy** so Vercel picks up the new variable.
