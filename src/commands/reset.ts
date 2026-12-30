import {
  InteractionContextType,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
} from 'discord.js';
import { deleteApplicationsByGuild, getSettings } from '../db.js';
import { resolveTextChannel } from '../interactions/guild-checks.js';
import { TEXT } from '../ui/text.js';
import type { SlashCommand } from './types.js';

export const resetCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('reset')
    .setDescription('Delete all whitelist applications for this server')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .setContexts(InteractionContextType.Guild)
    .addBooleanOption((opt) =>
      opt
        .setName('confirm')
        .setDescription('Set to true to confirm deleting all applications')
        .setRequired(true),
    ),

  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    if (!interaction.guild || !interaction.guildId) {
      await interaction.editReply({ content: TEXT.common.guildOnly });
      return;
    }

    if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
      await interaction.editReply({ content: TEXT.common.notAllowed });
      return;
    }

    const confirm = interaction.options.getBoolean('confirm', true);
    if (!confirm) {
      await interaction.editReply({ content: TEXT.reset.confirmRequired });
      return;
    }

    const { deletedCount, resetAt } = deleteApplicationsByGuild(
      interaction.guildId,
    );

    const settings = getSettings(interaction.guildId);
    if (settings.log_channel_id) {
      const logChannel = await resolveTextChannel(
        interaction.guild,
        settings.log_channel_id,
      );
      if (logChannel) {
        await logChannel
          .send(TEXT.reset.logLine(interaction.user.id, resetAt, deletedCount))
          .catch((error) => {
            console.error(
              `Failed to write reset log to channel ${settings.log_channel_id}:`,
              error,
            );
          });
      } else {
        console.warn(
          `Configured log channel ${settings.log_channel_id} no longer exists in guild ${interaction.guildId}.`,
        );
      }
    }

    await interaction.editReply({
      content: TEXT.reset.done(deletedCount),
    });
  },
};
