import {
  Client,
  Collection,
  Events,
  GatewayIntentBits,
  MessageFlags,
  type Interaction,
} from 'discord.js';
import { commands, type SlashCommand } from './commands/index.js';
import { APPLY_BUTTON_ID } from './commands/setup.js';
import { loadConfig } from './config.js';
import { closeDb, initDb } from './db.js';
import {
  APPLY_MODAL_ID,
  REVIEW_APPROVE_PREFIX,
  REVIEW_DENY_PREFIX,
  handleApplyButton,
  handleApplyModalSubmit,
} from './interactions/apply.js';
import { handleReviewButton } from './interactions/review.js';
import { registerGuildCommands } from './register.js';
import { TEXT } from './ui/text.js';

async function routeInteraction(
  interaction: Interaction,
  commandMap: Collection<string, SlashCommand>,
): Promise<void> {
  if (interaction.isChatInputCommand()) {
    const command = commandMap.get(interaction.commandName);
    if (!command) {
      await interaction.reply({
        content: TEXT.common.unknownCommand(interaction.commandName),
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    await command.execute(interaction);
    return;
  }

  if (interaction.isButton()) {
    if (interaction.customId === APPLY_BUTTON_ID) {
      await handleApplyButton(interaction);
      return;
    }

    if (interaction.customId.startsWith(REVIEW_APPROVE_PREFIX)) {
      const id = Number(
        interaction.customId.slice(REVIEW_APPROVE_PREFIX.length),
      );
      if (Number.isInteger(id) && id > 0) {
        await handleReviewButton(interaction, 'approve', id);
      }
      return;
    }

    if (interaction.customId.startsWith(REVIEW_DENY_PREFIX)) {
      const id = Number(interaction.customId.slice(REVIEW_DENY_PREFIX.length));
      if (Number.isInteger(id) && id > 0) {
        await handleReviewButton(interaction, 'deny', id);
      }
      return;
    }
  }

  if (interaction.isModalSubmit() && interaction.customId === APPLY_MODAL_ID) {
    await handleApplyModalSubmit(interaction);
  }
}

async function handleInteractionSafely(
  interaction: Interaction,
  commandMap: Collection<string, SlashCommand>,
): Promise<void> {
  try {
    await routeInteraction(interaction, commandMap);
  } catch (error) {
    console.error(error);

    if (!interaction.isRepliable()) {
      return;
    }

    const errorMessage = 'Что-то сломалось, попробуй ещё раз.';

    try {
      if (interaction.deferred && !interaction.replied) {
        await interaction.editReply({ content: errorMessage });
      } else if (interaction.replied) {
        await interaction.followUp({ content: errorMessage, ephemeral: true });
      } else {
        await interaction.reply({ content: errorMessage, ephemeral: true });
      }
    } catch (replyError) {
      console.error('Failed to send error response:', replyError);
    }
  }
}

async function main(): Promise<void> {
  const config = loadConfig();
  initDb();

  const client = new Client({
    intents: [GatewayIntentBits.Guilds],
  });

  const commandMap = new Collection<string, SlashCommand>();
  for (const command of commands) {
    commandMap.set(command.data.name, command);
  }

  client.once(Events.ClientReady, async (readyClient) => {
    console.log(`Logged in as ${readyClient.user.tag}`);

    for (const guild of readyClient.guilds.cache.values()) {
      try {
        await registerGuildCommands(guild.id);
        console.log(`[commands] ${guild.name} (${guild.id}): registered`);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error(
          `[commands] ${guild.name} (${guild.id}): failed (${message})`,
        );
      }
    }
  });

  client.on(Events.GuildCreate, async (guild) => {
    try {
      await registerGuildCommands(guild.id);
      console.log(`Registered commands on new guild: ${guild.name} (${guild.id})`);
    } catch (error) {
      console.error(
        `Failed to register commands on new guild ${guild.name} (${guild.id}):`,
        error,
      );
    }
  });

  client.on(Events.InteractionCreate, (interaction) => {
    void handleInteractionSafely(interaction, commandMap);
  });

  const shutdown = () => {
    console.log('Shutting down gracefully...');
    client.destroy();
    closeDb();
    process.exit(0);
  };

  process.once('SIGINT', shutdown);

  await client.login(config.token);
}

main().catch((error: unknown) => {
  console.error('Fatal error starting bot:', error);
  closeDb();
  process.exit(1);
});
