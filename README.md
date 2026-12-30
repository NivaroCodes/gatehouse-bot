<div align="center">
  <img src="./gatehouse-icon.png" alt="Gatehouse" width="96" />
  <h1>Gatehouse</h1>
  <p>Discord whitelist application bot for roleplay servers with per-guild SQLite storage.</p>

  ![Node](https://img.shields.io/badge/node-%3E%3D22-3c873a?logo=node.js&logoColor=white)
  ![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)
  ![discord.js](https://img.shields.io/badge/discord.js-v14-5865F2?logo=discord&logoColor=white)
  ![SQLite](https://img.shields.io/badge/SQLite-node%3Asqlite-003B57?logo=sqlite&logoColor=white)
  ![Status](https://img.shields.io/badge/status-beta-b6ff3b)
</div>

---

**Contents:** [What it does](#what-it-does) · [How it works](#how-it-works) · [Commands](#commands) · [Quick start](#quick-start) · [Configuration](#configuration) · [Data and backup](#data-and-backup) · [Project structure](#project-structure)

## What it does

Gatehouse automates whitelist onboarding for Discord roleplay communities:

- **Structured applications** — Players apply through a Discord modal (`Character name`, `Age (IC) / Your age (OOC)`, `Timezone`, `Experience`, `Why join`).
- **Staff review queue** — Submissions are posted to the server's applications channel with **Approve** and **Deny** buttons.
- **Role & DM automation** — Approving grants the configured whitelist role, updates the embed, notifies the applicant via DM, and logs the decision.
- **Cooldown & duplicate protection** — Blocks duplicate pending/approved applications and enforces a configurable re-application cooldown after denial.
- **Multi-server isolation** — Settings, application numbering (`#1`, `#2`, ...), and statistics are strictly scoped per `guild_id`.

## How it works

1. Run `/init` (or configure manually with `/config` and `/setup`). Gatehouse creates or adopts the `Whitelisted` role, `#applications`, and `#log`, and posts the application panel.
2. On startup (`ClientReady`) and whenever the bot joins a new server (`GuildCreate`), slash commands are automatically registered per guild.
3. A player clicks **Apply**, fills out the modal, and submits. The bot stores the application in SQLite and posts it for staff review.
4. A staff member with **Manage Server** clicks **Approve** or **Deny**. The bot updates the database, edits the review card with the decision and `<t:UNIX:f>` timestamp, disables the buttons, DMs the applicant, and writes a log entry.

## Commands

| Command | Description | Who can use |
| --- | --- | --- |
| `/init` | Idempotently creates or repairs the `Whitelisted` role, `#applications` and `#log` channels, and the application panel message. | `Administrator` |
| `/stats` | Shows total, pending, approved, and denied applications, approval rate, and average review time in hours. | `Administrator` |
| `/myapp` | Shows your latest whitelist application status and timestamps in the current server. | Any member |
| `/reset` | Deletes all whitelist applications for the current server (requires `confirm: true`) and logs the reset. | `Administrator` |
| `/config` | Configures `review-channel`, `whitelist-role`, `log-channel`, or `cooldown` (hours) for the current server. | `Administrator` |
| `/setup` | Posts the public application panel embed with the **Apply** button in the current channel. | `Administrator` |
| `/ping` | Health-check command that replies `pong`. | Any member |

> **Note:** Clicking **Approve** or **Deny** on an application requires the **Manage Server** (`ManageGuild`) permission. `/init` also requires the bot to have `Manage Roles`, `Manage Channels`, `View Channels`, `Send Messages`, and `Embed Links`.

## Quick start

**Prerequisites:** Node.js 22+ (Node.js 24 recommended for built-in `node:sqlite`) and a Discord bot token with the `bot` and `applications.commands` OAuth2 scopes.

```bash
git clone https://github.com/NivaroCodes/gatehouse-bot.git
cd gatehouse-bot
npm install
cp .env.example .env
```

Fill in `.env`, then run:

```bash
npm run deploy   # Optional: registers commands immediately to GUILD_ID
npm run dev      # Starts the bot in watch mode with tsx
```

For production:

```bash
npm run build
npm start
```

## Configuration

Environment variables (`.env`, see [`.env.example`](./.env.example)):

| Variable | Required | Description |
| --- | --- | --- |
| `DISCORD_TOKEN` | Yes | Discord bot token from the Developer Portal. |
| `CLIENT_ID` | Yes | Discord application (client) ID. |
| `GUILD_ID` | No | Optional guild ID for fast local registration via `npm run deploy`. |

All per-server settings (`review_channel_id`, `whitelist_role_id`, `log_channel_id`, `panel_message_id`, `deny_cooldown_hours` defaulting to `24`) are stored in SQLite and managed via `/init` or `/config`.

## Data and backup

- **Database location:** `./data/gatehouse.db` (created automatically on boot in WAL mode; `gatehouse.db-wal` and `gatehouse.db-shm` may also appear while running).
- **Backup while stopped:** Stop the bot (`Ctrl+C` / `SIGINT` for graceful shutdown) and copy `./data/gatehouse.db`.
- **Backup while running:**
  ```bash
  sqlite3 data/gatehouse.db ".backup 'data/gatehouse-backup.db'"
  ```

## Project structure

```text
gatehouse-bot/
├── src/
│   ├── commands/          # /init, /config, /setup, /stats, /myapp, /reset, /ping
│   ├── interactions/      # Apply modal, approve/deny button handlers, guild checks
│   ├── ui/                # English UI strings, Discord timestamp helper, panel builder
│   ├── config.ts          # Environment variable validation
│   ├── db.ts              # SQLite schema, migrations, and prepared statements
│   ├── register.ts        # Per-guild slash command registration
│   ├── deploy-commands.ts # CLI script for GUILD_ID deployment
│   └── index.ts           # Entrypoint, error boundary, and SIGINT shutdown
├── gatehouse-icon.png     # Project icon
├── .env.example
├── .gitignore
├── package.json
└── tsconfig.json
```

---

Proprietary software — source code is not open-source; all rights reserved by the author.
