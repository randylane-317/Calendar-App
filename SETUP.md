# Our Calendar — Setup Guide

## Run locally

```bash
# 1. Install all dependencies
npm run install:all

# 2. Copy and fill in your env file
cp .env.example .env
# Edit .env — at minimum set JWT_SECRET to any random string

# 3. Start dev server (frontend on :5173, backend on :3001)
npm run dev
```

Open http://localhost:5173 — the first two people to visit will register their name, username, password, and pick a color. After that, registration closes.

---

## Environment variables

| Variable | Required | Description |
|---|---|---|
| `JWT_SECRET` | **Yes** | Any long random string (e.g. `openssl rand -hex 32`) |
| `PORT` | No | Backend port (default 3001) |
| `DB_PATH` | No | Path to SQLite file (default `./data/calendar.db`) |
| `GMAIL_USER` | No | Gmail address for email reminders |
| `GMAIL_APP_PASSWORD` | No | Gmail App Password (not your regular password) — generate at myaccount.google.com/apppasswords |
| `VAPID_PUBLIC_KEY` | No | For browser push notifications |
| `VAPID_PRIVATE_KEY` | No | For browser push notifications |

### Generating VAPID keys (push notifications)
```bash
npx web-push generate-vapid-keys
```
Paste both keys into your `.env`.

---

## Deploy to Render (paid, about $7.25/month)

`render.yaml` sets up a web service on Render's smallest paid plan (`0.5c-512mb`, $7/month) with a 1 GB persistent disk ($0.25/month). Prices are from December 2026; check [render.com/pricing](https://render.com/pricing).

**Don't switch it to the free plan.** Free services can't have a disk, so [Render erases the SQLite file](https://render.com/docs/free) on every restart, redeploy, or idle spin-down. That deletes both accounts and all events, and reopens registration to anyone with the URL. Free services also sleep after 15 minutes without traffic, which stops reminders, and block the ports used to send email.

### New deployment

1. Push this repo to GitHub
2. In the [Render dashboard](https://dashboard.render.com), choose **New > Blueprint** and connect your repo. **New > Web Service** does not apply `render.yaml`.
3. Enter the Gmail and VAPID values when prompted (all optional)
4. Review the plan and disk, then click **Deploy Blueprint**

### Moving an existing free service

**Save your data first.** The deploy that attaches the disk replaces the old files, and the disk starts empty. Copy out any events and groceries you want to keep before you merge or sync this config, then register both accounts again afterwards.

- **Created from a Blueprint:** with Auto Sync on, pushing a changed `render.yaml` to the linked branch applies the paid plan and disk, and starts billing.
- **Created as a Web Service:** `render.yaml` is ignored. In the dashboard, change the plan, set `DB_PATH` to `/var/data/calendar.db`, and add a 1 GB disk mounted at `/var/data`.

### Data and backups

The database is stored at `/var/data/calendar.db`. Only files under `/var/data` survive a deploy, so `DB_PATH` must stay inside it. Render snapshots the disk daily and keeps snapshots for 7 days. Each deploy causes a few seconds of downtime, because a service with a disk can't run two copies at once.

---

## First-time use

1. Open the app URL
2. Click **"Create your account"** — first person enters their name, picks a color, sets a password
3. Share the URL with your partner — they do the same
4. After two accounts exist, registration is permanently closed
5. Both of you can now log in from any device
