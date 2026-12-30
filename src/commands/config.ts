import {
  ChannelType,
  InteractionContextType,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
} from 'discord.js';
import {
  setDenyCooldown,
  setLogChannel,
  setReviewChannel,
  setWhitelistRole,
} from '../db.js';
import { TEXT } from '../ui/text.js';
import type { SlashCommand } from './types.js';

export const configCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('config')
    .setDescription('Configure Gatehouse whitelist settings')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .setContexts(InteractionContextType.Guild)
    .addSubcommand((sub) =>
      sub
        .setName('review-channel')
        .setDescription('Set the channel where applications are sent for review')
        .addChannelOption((opt) =>
          opt
            .setName('channel')
            .setDescription('Review channel')
            .addChannelTypes(ChannelType.GuildText)
            .setRequired(true),
        ),
    )
    .addSubcommand((sub) =>
      sub
        .setName('whitelist-role')
        .setDescription('Set the role granted to approved applicants')
        .addRoleOption((opt) =>
          opt.setName('role').setDescription('Whitelist role').setRequired(true),
        ),
    )
    .addSubcommand((sub) =>
      sub
        .setName('log-channel')
        .setDescription('Set the channel where review decisions are logged')
        .addChannelOption((opt) =>
          opt
            .setName('channel')
            .setDescription('Log channel')
            .addChannelTypes(ChannelType.GuildText)
            .setRequired(true),
        ),
    )
    .addSubcommand((sub) =>
      sub
        .setName('cooldown')
        .setDescription('Set how many hours a denied applicant must wait to reapply')
        .addIntegerOption((opt) =>
          opt
            .setName('hours')
            .setDescription('Cooldown in hours')
            .setMinValue(0)
            .setRequired(true),
        ),
    ),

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

    const sub = interaction.options.getSubcommand(true);

    switch (sub) {
      case 'review-channel': {
        const channel = interaction.options.getChannel('channel', true);
        setReviewChannel(interaction.guildId, channel.id);
        await interaction.editReply({
          content: TEXT.config.savedReviewChannel(channel.id),
        });
        break;
      }
      case 'whitelist-role': {
        const role = interaction.options.getRole('role', true);
        setWhitelistRole(interaction.guildId, role.id);
        await interaction.editReply({
          content: TEXT.config.savedWhitelistRole(role.id),
        });
        break;
      }
      case 'log-channel': {
        const channel = interaction.options.getChannel('channel', true);
        setLogChannel(interaction.guildId, channel.id);
        await interaction.editReply({
          content: TEXT.config.savedLogChannel(channel.id),
        });
        break;
      }
      case 'cooldown': {
        const hours = interaction.options.getInteger('hours', true);
        setDenyCooldown(interaction.guildId, hours);
        await interaction.editReply({
          content: TEXT.config.savedCooldown(hours),
        });
        break;
      }
    }
  },
};
