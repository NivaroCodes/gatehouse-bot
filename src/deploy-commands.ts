import { REST, Routes } from 'discord.js';
import { loadConfig } from './config.js';
import { pingCommand } from './commands/ping.js';

const commands = [pingCommand.data.toJSON()];

async function deployCommands(): Promise<void> {
  const config = loadConfig();
  const rest = new REST().setToken(config.token);

  console.log(`Registering ${commands.length} slash command(s) for guild ${config.guildId}...`);

  await rest.put(Routes.applicationGuildCommands(config.clientId, config.guildId), {
    body: commands,
  });

  console.log('Successfully registered guild slash commands.');
}

deployCommands().catch((error: unknown) => {
  console.error('Failed to register slash commands:', error);
  process.exit(1);
});
