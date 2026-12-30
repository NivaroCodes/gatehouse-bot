import { loadConfig } from './config.js';
import { registerGuildCommands } from './register.js';

async function deployCommands(): Promise<void> {
  const config = loadConfig();

  if (!config.guildId) {
    console.log(
      'GUILD_ID is not set in .env; skipping guild command registration.',
    );
    return;
  }

  await registerGuildCommands(config.guildId);
}

deployCommands().catch((error: unknown) => {
  console.error('Failed to register slash commands:', error);
  process.exit(1);
});
