import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync, type StatementSync } from 'node:sqlite';

export type ApplicationStatus = 'pending' | 'approved' | 'denied';

export interface GuildSettings {
  guild_id: string;
  review_channel_id: string | null;
  whitelist_role_id: string | null;
  log_channel_id: string | null;
  panel_message_id: string | null;
  deny_cooldown_hours: number;
}

export interface ApplicationRow {
  id: number;
  guild_id: string;
  number: number;
  user_id: string;
  username: string;
  char_name: string;
  ic_age: string;
  ooc_age: string;
  timezone: string;
  experience: string;
  reason: string;
  status: ApplicationStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface GuildStats {
  total: number;
  pending: number;
  approved: number;
  denied: number;
  avg_review_hours: number | null;
}

const DB_PATH = path.resolve(process.cwd(), 'data', 'gatehouse.db');
const LEGACY_TEST_GUILD_ID = '1587724032441323663';

let db: DatabaseSync | null = null;
let stmts: {
  getSettings: StatementSync;
  upsertReviewChannel: StatementSync;
  upsertWhitelistRole: StatementSync;
  upsertLogChannel: StatementSync;
  upsertCooldown: StatementSync;
  upsertInitSettings: StatementSync;
  getLatestApplication: StatementSync;
  getApplicationById: StatementSync;
  getNextApplicationNumber: StatementSync;
  insertApplication: StatementSync;
  updateApplicationReview: StatementSync;
  deleteApplicationsByGuild: StatementSync;
  getStats: StatementSync;
} | null = null;

function requireStmts() {
  if (!stmts) {
    throw new Error('Database not initialized. Call initDb() first.');
  }
  return stmts;
}

export function initDb(): void {
  if (db) {
    return;
  }

  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  db = new DatabaseSync(DB_PATH);
  db.exec('PRAGMA journal_mode = WAL;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      guild_id TEXT PRIMARY KEY,
      review_channel_id TEXT,
      whitelist_role_id TEXT,
      log_channel_id TEXT,
      panel_message_id TEXT,
      deny_cooldown_hours INTEGER NOT NULL DEFAULT 24
    );

    CREATE TABLE IF NOT EXISTS applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      number INTEGER NOT NULL,
      user_id TEXT NOT NULL,
      username TEXT NOT NULL,
      char_name TEXT NOT NULL,
      ic_age TEXT NOT NULL,
      ooc_age TEXT NOT NULL,
      timezone TEXT NOT NULL,
      experience TEXT NOT NULL,
      reason TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('pending', 'approved', 'denied')),
      reviewed_by TEXT,
      reviewed_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_applications_guild_user
      ON applications (guild_id, user_id, id DESC);
  `);

  const settingsColumns = db.prepare('PRAGMA table_info(settings)').all() as Array<{
    name: string;
  }>;
  if (!settingsColumns.some((col) => col.name === 'panel_message_id')) {
    db.exec('ALTER TABLE settings ADD COLUMN panel_message_id TEXT;');
  }
  if (!settingsColumns.some((col) => col.name === 'guild_id')) {
    db.exec('ALTER TABLE settings ADD COLUMN guild_id TEXT;');
  }

  const appColumns = db.prepare('PRAGMA table_info(applications)').all() as Array<{
    name: string;
  }>;
  if (!appColumns.some((col) => col.name === 'guild_id')) {
    db.exec('ALTER TABLE applications ADD COLUMN guild_id TEXT;');
  }
  if (!appColumns.some((col) => col.name === 'number')) {
    db.exec('ALTER TABLE applications ADD COLUMN number INTEGER;');
  }

  db.prepare(
    "UPDATE OR IGNORE settings SET guild_id = ? WHERE guild_id IS NULL OR guild_id = ''",
  ).run(LEGACY_TEST_GUILD_ID);
  db.prepare(
    "UPDATE applications SET guild_id = ? WHERE guild_id IS NULL OR guild_id = ''",
  ).run(LEGACY_TEST_GUILD_ID);
  db.exec('UPDATE applications SET number = id WHERE number IS NULL;');
  db.exec(
    'CREATE UNIQUE INDEX IF NOT EXISTS idx_applications_guild_number ON applications (guild_id, number);',
  );

  stmts = {
    getSettings: db.prepare(
      'SELECT guild_id, review_channel_id, whitelist_role_id, log_channel_id, panel_message_id, deny_cooldown_hours FROM settings WHERE guild_id = ?',
    ),
    upsertReviewChannel: db.prepare(`
      INSERT INTO settings (guild_id, review_channel_id)
      VALUES (?, ?)
      ON CONFLICT(guild_id) DO UPDATE SET review_channel_id = excluded.review_channel_id
    `),
    upsertWhitelistRole: db.prepare(`
      INSERT INTO settings (guild_id, whitelist_role_id)
      VALUES (?, ?)
      ON CONFLICT(guild_id) DO UPDATE SET whitelist_role_id = excluded.whitelist_role_id
    `),
    upsertLogChannel: db.prepare(`
      INSERT INTO settings (guild_id, log_channel_id)
      VALUES (?, ?)
      ON CONFLICT(guild_id) DO UPDATE SET log_channel_id = excluded.log_channel_id
    `),
    upsertCooldown: db.prepare(`
      INSERT INTO settings (guild_id, deny_cooldown_hours)
      VALUES (?, ?)
      ON CONFLICT(guild_id) DO UPDATE SET deny_cooldown_hours = excluded.deny_cooldown_hours
    `),
    upsertInitSettings: db.prepare(`
      INSERT INTO settings (
        guild_id, review_channel_id, whitelist_role_id, log_channel_id, panel_message_id
      )
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(guild_id) DO UPDATE SET
        review_channel_id = excluded.review_channel_id,
        whitelist_role_id = excluded.whitelist_role_id,
        log_channel_id = excluded.log_channel_id,
        panel_message_id = excluded.panel_message_id
    `),
    getLatestApplication: db.prepare(`
      SELECT * FROM applications
      WHERE guild_id = ? AND user_id = ?
      ORDER BY id DESC
      LIMIT 1
    `),
    getApplicationById: db.prepare(
      'SELECT * FROM applications WHERE id = ? AND guild_id = ?',
    ),
    getNextApplicationNumber: db.prepare(
      'SELECT COALESCE(MAX(number), 0) + 1 AS next_number FROM applications WHERE guild_id = ?',
    ),
    insertApplication: db.prepare(`
      INSERT INTO applications (
        guild_id, number, user_id, username, char_name, ic_age, ooc_age,
        timezone, experience, reason, status, created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)
    `),
    updateApplicationReview: db.prepare(`
      UPDATE applications
      SET status = ?, reviewed_by = ?, reviewed_at = ?
      WHERE id = ? AND guild_id = ? AND status = 'pending'
    `),
    deleteApplicationsByGuild: db.prepare(
      'DELETE FROM applications WHERE guild_id = ?',
    ),
    getStats: db.prepare(`
      SELECT
        COUNT(*) AS total,
        COALESCE(SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END), 0) AS pending,
        COALESCE(SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END), 0) AS approved,
        COALESCE(SUM(CASE WHEN status = 'denied' THEN 1 ELSE 0 END), 0) AS denied,
        AVG(
          CASE
            WHEN reviewed_at IS NOT NULL
            THEN (julianday(reviewed_at) - julianday(created_at)) * 24.0
            ELSE NULL
          END
        ) AS avg_review_hours
      FROM applications
      WHERE guild_id = ?
    `),
  };
}

export function closeDb(): void {
  if (db) {
    db.close();
    db = null;
    stmts = null;
  }
}

export function getSettings(guildId: string): GuildSettings {
  const row = requireStmts().getSettings.get(guildId) as GuildSettings | undefined;
  return (
    row ?? {
      guild_id: guildId,
      review_channel_id: null,
      whitelist_role_id: null,
      log_channel_id: null,
      panel_message_id: null,
      deny_cooldown_hours: 24,
    }
  );
}

export function saveInitSettings(input: {
  guildId: string;
  reviewChannelId: string | null;
  whitelistRoleId: string | null;
  logChannelId: string | null;
  panelMessageId: string | null;
}): void {
  requireStmts().upsertInitSettings.run(
    input.guildId,
    input.reviewChannelId,
    input.whitelistRoleId,
    input.logChannelId,
    input.panelMessageId,
  );
}

export function setReviewChannel(guildId: string, channelId: string): void {
  requireStmts().upsertReviewChannel.run(guildId, channelId);
}

export function setWhitelistRole(guildId: string, roleId: string): void {
  requireStmts().upsertWhitelistRole.run(guildId, roleId);
}

export function setLogChannel(guildId: string, channelId: string): void {
  requireStmts().upsertLogChannel.run(guildId, channelId);
}

export function setDenyCooldown(guildId: string, hours: number): void {
  requireStmts().upsertCooldown.run(guildId, hours);
}

export function getLatestApplication(guildId: string, userId: string): ApplicationRow | null {
  const row = requireStmts().getLatestApplication.get(guildId, userId) as
    | ApplicationRow
    | undefined;
  return row ?? null;
}

export function getApplicationById(
  id: number,
  guildId: string,
): ApplicationRow | null {
  const row = requireStmts().getApplicationById.get(id, guildId) as
    | ApplicationRow
    | undefined;
  return row ?? null;
}

export function createApplication(input: {
  guildId: string;
  userId: string;
  username: string;
  charName: string;
  icAge: string;
  oocAge: string;
  timezone: string;
  experience: string;
  reason: string;
}): { id: number; number: number; createdAt: string } {
  if (!db) {
    throw new Error('Database not initialized. Call initDb() first.');
  }

  const s = requireStmts();
  db.exec('BEGIN IMMEDIATE;');
  try {
    const row = s.getNextApplicationNumber.get(input.guildId) as {
      next_number: number;
    };
    const nextNumber = row.next_number;

    const createdAt = new Date().toISOString();
    const result = s.insertApplication.run(
      input.guildId,
      nextNumber,
      input.userId,
      input.username,
      input.charName,
      input.icAge,
      input.oocAge,
      input.timezone,
      input.experience,
      input.reason,
      createdAt,
    );

    db.exec('COMMIT;');
    return {
      id: Number(result.lastInsertRowid),
      number: nextNumber,
      createdAt,
    };
  } catch (error) {
    db.exec('ROLLBACK;');
    throw error;
  }
}

export function updateApplicationReview(
  id: number,
  guildId: string,
  status: 'approved' | 'denied',
  reviewerId: string,
): string | null {
  const reviewedAt = new Date().toISOString();
  const result = requireStmts().updateApplicationReview.run(
    status,
    reviewerId,
    reviewedAt,
    id,
    guildId,
  );
  return Number(result.changes) > 0 ? reviewedAt : null;
}

export function deleteApplicationsByGuild(guildId: string): {
  deletedCount: number;
  resetAt: string;
} {
  const resetAt = new Date().toISOString();
  const result = requireStmts().deleteApplicationsByGuild.run(guildId);
  return {
    deletedCount: Number(result.changes),
    resetAt,
  };
}

export function getStats(guildId: string): GuildStats {
  const row = requireStmts().getStats.get(guildId) as GuildStats | undefined;
  return (
    row ?? {
      total: 0,
      pending: 0,
      approved: 0,
      denied: 0,
      avg_review_hours: null,
    }
  );
}
