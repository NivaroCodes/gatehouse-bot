import 'dotenv/config';

export interface BotConfig {
  token: string;
  clientId: string;
  guildId: string | null;
}

const REQUIRED_ENV_VARS = ['DISCORD_TOKEN', 'CLIENT_ID'] as const;

export function loadConfig(): BotConfig {
  const missing = REQUIRED_ENV_VARS.filter((key) => !process.env[key]?.trim());

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variable(s): ${missing.join(', ')}. ` +
        'Copy .env.example to .env and fill in the values.',
    );
  }

  const guildId = process.env.GUILD_ID?.trim();

  return {
    token: process.env.DISCORD_TOKEN!.trim(),
    clientId: process.env.CLIENT_ID!.trim(),
    guildId: guildId && guildId.length > 0 ? guildId : null,
  };
}
