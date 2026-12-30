# Gatehouse

A Discord bot for managing roleplay server whitelist applications. Applicants submit a structured form via an interactive modal, staff review submissions with one-click Approve/Deny buttons, and all per-server settings and application records are stored in SQLite.

## Stack

- **Runtime:** Node.js 24 (uses built-in `node:sqlite`)
- **Language:** TypeScript (strict mode, CommonJS)
- **Discord API:** `discord.js` v14
- **Dev runner:** `tsx`
- **Config:** `dotenv`

## Requirements

- **Node.js 22+** (Node.js 24 recommended; `node:sqlite` is required)
- **Discord Bot Application** with:
  - `DISCORD_TOKEN` and `CLIENT_ID` from the [Discord Developer Portal](https://discord.com/developers/applications)
  - OAuth2 invite scopes: `bot` and `applications.commands`
  - Bot permissions on the server: `Manage Roles`, `Manage Channels`, `View Channels`, `Send Messages`, `Embed Links`

## Installation

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create `.env` from `.env.example`:
   ```bash
   cp .env.example .env
   ```
   Fill in `DISCORD_TOKEN` and `CLIENT_ID`. `GUILD_ID` is optional (used only by `npm run deploy` for fast local guild registration; the bot also registers commands automatically on startup and when joining a new server).

3. Register slash commands (optional if `GUILD_ID` is set):
   ```bash
   npm run deploy
   ```

4. Run in development:
   ```bash
   npm run dev
   ```

5. Build and run in production:
   ```bash
   npm run build
   npm start
   ```

## Commands

| Command | Description | Required Permissions |
| --- | --- | --- |
| `/init` | Idempotently creates or repairs the `Whitelisted` role, `#applications` and `#log` channels, and the application panel message. | User: `Administrator` • Bot: `Manage Roles`, `Manage Channels`, `View Channels`, `Send Messages`, `Embed Links` |
| `/stats` | Displays total, pending, approved, and denied applications, approval rate, and average review time in hours for the current server. | User: `Administrator` |
| `/myapp` | Shows your latest whitelist application status and timestamps for the current server. | Any server member |
| `/reset` | Deletes all whitelist applications for the current server (requires `confirm: true`) and logs the action. | User: `Administrator` |
| `/config` | Manually configures `review-channel`, `whitelist-role`, `log-channel`, or `cooldown` (hours). | User: `Administrator` |
| `/setup` | Posts the public application panel in the current channel. | User: `Administrator` |
| `/ping` | Health-check command that replies `pong`. | Any server member |

Reviewing submitted applications (clicking **Approve** / **Deny** buttons) requires the **Manage Server** (`ManageGuild`) permission.

## Project Structure

```text
gatehouse-bot/
├── src/
│   ├── commands/          # Slash command definitions (/init, /config, /setup, /stats, /myapp, /reset, /ping)
│   ├── interactions/      # Button & modal handlers (apply flow, approve/deny review, guild checks)
│   ├── ui/                # Centralized English UI strings, timestamp formatting, and panel builder
│   ├── config.ts          # Environment variable loader and validation
│   ├── db.ts              # SQLite schema, migrations, and prepared statements
│   ├── register.ts        # Guild slash command registration helper
│   ├── deploy-commands.ts # CLI script to deploy commands to GUILD_ID
│   └── index.ts           # Bot entrypoint, interaction error boundary, and SIGINT shutdown
├── data/                  # SQLite database files (created automatically on boot)
├── .env.example           # Environment variable template
├── .gitignore
├── package.json
└── tsconfig.json
```

## Database & Backups

- The SQLite database is stored at `./data/gatehouse.db` (created automatically on first boot).
- SQLite runs in **WAL mode**, so you may also see `gatehouse.db-wal` and `gatehouse.db-shm` alongside `gatehouse.db`.
- **Safe backup:**
  - **While stopped:** Stop the bot (`Ctrl+C` / `SIGINT` for graceful shutdown) and copy `./data/gatehouse.db` (plus any `-wal` / `-shm` files if present).
  - **While running:** Use SQLite's online backup command:
    ```bash
    sqlite3 data/gatehouse.db ".backup 'data/gatehouse-backup.db'"
    ```
