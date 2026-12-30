import 'dotenv/config';

export interface BotConfig {
  token: string;
  clientId: string;
  guildId: string;
}

const REQUIRED_ENV_VARS = ['DISCORD_TOKEN', 'CLIENT_ID', 'GUILD_ID'] as const;

export function loadConfig(): BotConfig {
  const missing = REQUIRED_ENV_VARS.filter((key) => !process.env[key]?.trim());

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variable(s): ${missing.join(', ')}. ` +
        'Copy .env.example to .env and fill in the values.',
    );
  }

  return {
    token: process.env.DISCORD_TOKEN!.trim(),
    clientId: process.env.CLIENT_ID!.trim(),
    guildId: process.env.GUILD_ID!.trim(),
  };
}
