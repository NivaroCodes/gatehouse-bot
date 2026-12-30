import { REST, Routes } from 'discord.js';
import { commands } from './commands/index.js';
import { loadConfig } from './config.js';

export async function registerGuildCommands(guildId: string): Promise<void> {
  const config = loadConfig();
  const rest = new REST().setToken(config.token);
  const body = commands.map((cmd) => cmd.data.toJSON());

  console.log(
    `Registering ${body.length} slash command(s) for guild ${guildId}...`,
  );

  await rest.put(Routes.applicationGuildCommands(config.clientId, guildId), {
    body,
  });

  console.log(`Successfully registered slash commands for guild ${guildId}.`);
}
