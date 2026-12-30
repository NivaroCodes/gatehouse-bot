import {
  InteractionContextType,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
} from 'discord.js';
import { getSettings } from '../db.js';
import { resolveRole, resolveTextChannel } from '../interactions/guild-checks.js';
import { APPLY_BUTTON_ID, buildPanelPayload } from '../ui/panel.js';
import { TEXT } from '../ui/text.js';
import type { SlashCommand } from './types.js';

export { APPLY_BUTTON_ID };

export const setupCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('setup')
    .setDescription('Post the whitelist application panel in this channel')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .setContexts(InteractionContextType.Guild),

  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    if (!interaction.guild || !interaction.guildId) {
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

    const settings = getSettings(interaction.guildId);
    if (!settings.review_channel_id) {
      await interaction.editReply({
        content: TEXT.validation.missingReviewChannelConfig,
      });
      return;
    }

    const reviewChannel = await resolveTextChannel(
      interaction.guild,
      settings.review_channel_id,
    );
    if (!reviewChannel) {
      await interaction.editReply({
        content: TEXT.validation.missingReviewChannelServer,
      });
      return;
    }

    if (!settings.whitelist_role_id) {
      await interaction.editReply({
        content: TEXT.validation.missingWhitelistRoleConfig,
      });
      return;
    }

    const whitelistRole = await resolveRole(
      interaction.guild,
      settings.whitelist_role_id,
    );
    if (!whitelistRole) {
      await interaction.editReply({
        content: TEXT.validation.missingWhitelistRoleServer,
      });
      return;
    }

    const channel = interaction.channel;
    if (!channel || !channel.isTextBased() || channel.isDMBased()) {
      await interaction.editReply({
        content: TEXT.setup.cannotPostHere,
      });
      return;
    }

    await channel.send(buildPanelPayload());

    await interaction.editReply({
      content: TEXT.setup.panelPosted,
    });
  },
};
