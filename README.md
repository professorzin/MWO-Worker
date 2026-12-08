# MWO2Bot — Cloudflare Workers + Node.js Edition

A clean, lightweight recreation of **@MWO2BOT** for **MovieWallahz Official**. One codebase supports a Cloudflare Worker webhook and (optionally) a Node.js HTTP server. A public landing website runs from the same web service.

> This is a new implementation, not a migration of the earlier ZIP or its database. Existing short codes **will not work** until their original channel-message mappings are imported. We do not have those mappings in this project.

## Features

- `/start CODE`: deliver a post from a configured private Telegram channel using `copyMessage`.
- `/start` and `/help`: professional onboarding with interactive buttons.
- Owner-only `/create 123 [title]` or `/create https://t.me/c/1234567890/123 [title]`: issue a 6-character deep link.
- Owner-only `/list`, `/stats`, and `/delete CODE`.
- `/id`: show your Telegram user ID.
- Auto-reuses an existing link for the same source message rather than creating duplicates.
- Secure Telegram webhook using the `secret_token` header.
- Public `/` website, `/health` status endpoint, and `/l/CODE` short URL redirect.
- D1 in Workers; persistent local JSON in one Node.js server process.

**Requirements:** a Telegram bot token from @BotFather, numeric Telegram owner user ID, numeric private channel ID like `-1001234567890`, Cloudflare account, Node.js >=22.12 (for Wrangler and setup scripts).

## A. Deploy on Cloudflare Workers

1. Add **@MWO2BOT as an administrator** of your private source channel. The bot needs access to messages it must copy. Do not enable Telegram content protection on source posts intended for copying.
2. Install Node.js >=22.12 and open a terminal in this directory:

   ```sh
   npm install
   npx wrangler login
   npx wrangler d1 create mwo2bot-db
   ```

3. The D1 command prints a UUID. Set `database_id` in `wrangler.jsonc` to this UUID (the binding must remain named `MWO_DB`). If Wrangler automatically modifies your config, confirm there is only one correct D1 binding.
4. Initialize the remote database and deploy:

   ```sh
   npm run db:remote
   npx wrangler secret put BOT_TOKEN
   npx wrangler secret put WEBHOOK_SECRET
   npx wrangler secret put OWNER_ID
   npx wrangler secret put SOURCE_CHANNEL_ID
   npm run deploy
   ```

   Each `secret put` prompts for the corresponding value. **Never paste your real bot token into `wrangler.jsonc`, code or GitHub.** `SOURCE_CHANNEL_ID` looks like `-1001234567890`. `WEBHOOK_SECRET` should be a random URL-safe value (letters, numbers, `_` or `-`), 1–256 characters.

5. Set `BOT_USERNAME` in `wrangler.jsonc` to `MWO2BOT` (already configured) or your actual username. Optionally set `CHANNEL_JOIN_URL` to an existing `https://t.me/...` channel invite link. For website copy, edit `SITE_NAME`.
6. Register the Telegram webhook at the URL Wrangler gives you (usually `https://mwo2bot.<your-subdomain>.workers.dev`). Copy `.env.example` to `.env` and fill in `BOT_TOKEN` and the **same** `WEBHOOK_SECRET` as above; then run:

   ```sh
   npm run webhook -- https://mwo2bot.YOUR-SUBDOMAIN.workers.dev
   ```

7. Open `https://mwo2bot.YOUR-SUBDOMAIN.workers.dev/health` and check for `{ "ok": true }`. Open your bot in Telegram and send `/start`. Message the bot `/id` to confirm `OWNER_ID`, if needed. The bot is now online with no always-on server.

**Optional local Workers testing:** Copy `.dev.vars.example` to `.dev.vars`, fill it with testing secrets, run `npm run db:local`, then `npm run dev`. Telegram cannot send HTTPS webhooks to a `localhost` URL without a publicly reachable HTTPS tunnel.

### How to create and test a link

Your source channel contains a post with message ID `456`. As the configured **owner**, message the bot privately:

```text
/create 456 Example Movie
```

The bot returns a link like:

```text
https://t.me/MWO2BOT?start=aB9zT3
```

Open it from another Telegram account, press **Start**, and the bot copies post 456 to that chat. You can also pass a private post URL such as `https://t.me/c/1234567890/456`. The channel number in that URL must match `SOURCE_CHANNEL_ID = -1001234567890`.

Links are references to existing posts, not duplicated media storage. Delete a post or revoke bot channel access and delivery may stop working. Telegram's protected content may also block copying. This application does **not** bypass private-channel membership or Telegram's content protection. Only use it to deliver content you are authorized to distribute.

### Source channel ID

Get the numeric channel ID from your existing channel tools, Telegram update logs, or the `channel_post.chat.id` field of Telegram webhook updates. It starts with `-100`. Bot owners' personal Telegram IDs (available with `/id`) are different from channel IDs.

## B. Run the same bot on a VPS / Render / Railway

For a **single Node.js process** with a persistent disk:

```sh
cp .env.example .env
# Fill in BOT_TOKEN, WEBHOOK_SECRET, OWNER_ID, SOURCE_CHANNEL_ID and BOT_USERNAME
npm install
npm run node
```

Expose HTTP port `3000` (or set `PORT`) through a public HTTPS endpoint, then register the webhook with `npm run webhook -- https://your-server.example.com`. The Node.js version uses `DATA_FILE=./storage/links.json` by default; mount a **persistent disk** at that location. Ephemeral hosts such as free dynos may delete this file on redeploy. Use **only one** Node process for this JSON adapter; use a transactional database if you run multiple replicas.

A `Dockerfile` is also included for Docker-friendly platforms. Inject `BOT_TOKEN`, `WEBHOOK_SECRET`, `OWNER_ID`, and `SOURCE_CHANNEL_ID` as service environment variables, expose port 3000, and mount a persistent volume at `/data`. You can serve the website and webhook through this **one hosting service**.

**Important:** Telegram permits one webhook URL per bot token. When switching hosting, run the `webhook` command with the new URL. D1 and local JSON are separate stores: source code is portable, **data is not synchronized automatically**. Export/import your link records if you migrate, or old deep links will stop resolving. The `links` table is intentionally simple to make code-preserving migration possible later.

## Owner commands

| Command | Action |
|---|---|
| `/create 456 Movie Name` | Issue or return existing URL for post 456 |
| `/create https://t.me/c/1234567890/456 Movie Name` | Same, using a private channel post URL |
| `/list` | Recent 10 links and delivery counts |
| `/stats` | Link count and successful deliveries |
| `/delete aB9zT3` | Deactivate a link |
| `/id` | Show your Telegram user ID |

## Routing and security

- `GET /` — public website
- `GET /health` — lightweight health check
- `GET /l/ABC123` — redirect a known code to a Telegram deep link
- `POST /telegram` — webhook, authenticated with Telegram secret header
- `BOT_TOKEN`, `WEBHOOK_SECRET`, `OWNER_ID`, `SOURCE_CHANNEL_ID` are **secrets**.
- `/create`, `/delete`, `/list`, and `/stats` work only in an authorized owner's private chat.
- Never share the bot token, `.env`, `.dev.vars`, or private-channel details publicly.
- `SOURCE_CHANNEL_ID` should refer to a channel controlled by you and authorized to serve the posts.

## Developer checks

```sh
npm test
npm run dev
```

The tests mock Telegram calls and exercise webhook security, link creation, user delivery and deletion; no bot token is required.

### Documentation

- Cloudflare Workers: https://developers.cloudflare.com/workers/
- Cloudflare D1: https://developers.cloudflare.com/d1/get-started/
- Telegram Bot API: https://core.telegram.org/bots/api
- Telegram bot deep links: https://core.telegram.org/bots/features#deep-linking
