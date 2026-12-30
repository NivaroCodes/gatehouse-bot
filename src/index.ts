import { Client, Collection, Events, GatewayIntentBits, MessageFlags } from 'discord.js';
import { loadConfig } from './config.js';
import { pingCommand, type SlashCommand } from './commands/ping.js';

async function main(): Promise<void> {
  const config = loadConfig();

  const client = new Client({
    intents: [GatewayIntentBits.Guilds],
  });

  const commands = new Collection<string, SlashCommand>();
  commands.set(pingCommand.data.name, pingCommand);

  client.once(Events.ClientReady, (readyClient) => {
    console.log(`Logged in as ${readyClient.user.tag}`);
  });

  client.on(Events.InteractionCreate, async (interaction) => {
    if (!interaction.isChatInputCommand()) {
      return;
    }

    const command = commands.get(interaction.commandName);
    if (!command) {
      console.error(`No command matching /${interaction.commandName} was found.`);
      return;
    }

    try {
      await command.execute(interaction);
    } catch (error) {
      console.error(`Error executing /${interaction.commandName}:`, error);
      const reply = {
        content: 'There was an error while executing this command.',
        flags: MessageFlags.Ephemeral,
      } as const;

      if (interaction.replied || interaction.deferred) {
        await interaction.followUp(reply);
      } else {
        await interaction.reply(reply);
      }
    }
  });

  await client.login(config.token);
}

main().catch((error: unknown) => {
  console.error('Fatal error starting bot:', error);
  process.exit(1);
});
