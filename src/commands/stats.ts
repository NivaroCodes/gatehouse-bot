import {
  Colors,
  EmbedBuilder,
  InteractionContextType,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
} from 'discord.js';
import { getStats } from '../db.js';
import { TEXT } from '../ui/text.js';
import type { SlashCommand } from './types.js';

export const statsCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('stats')
    .setDescription('View whitelist application statistics')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .setContexts(InteractionContextType.Guild),

  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    if (!interaction.guildId) {
      await interaction.editReply({
        content: TEXT.common.guildOnly,
      });
      return;
    }

    if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
      await interaction.editReply({
        content: TEXT.common.notAllowed,
      });
      return;
    }

    const stats = getStats(interaction.guildId);
    if (stats.total === 0) {
      await interaction.editReply({
        content: TEXT.stats.empty,
      });
      return;
    }

    const reviewed = stats.approved + stats.denied;
    const approvalRate =
      reviewed > 0 ? `${((stats.approved / reviewed) * 100).toFixed(1)}%` : 'N/A';
    const avgReviewHours =
      stats.avg_review_hours !== null
        ? `${stats.avg_review_hours.toFixed(2)}h`
        : 'N/A';

    const embed = new EmbedBuilder()
      .setTitle(TEXT.stats.title)
      .setDescription(
        TEXT.stats.body({
          total: stats.total,
          pending: stats.pending,
          approved: stats.approved,
          denied: stats.denied,
          approvalRate,
          avgReviewHours,
        }),
      )
      .setColor(Colors.Blurple);

    await interaction.editReply({
      embeds: [embed],
    });
  },
};
