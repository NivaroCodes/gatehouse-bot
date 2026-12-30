import {
  Colors,
  EmbedBuilder,
  InteractionContextType,
  MessageFlags,
  SlashCommandBuilder,
} from 'discord.js';
import { getLatestApplication } from '../db.js';
import { TEXT } from '../ui/text.js';
import type { SlashCommand } from './types.js';

const STATUS_COLOR = {
  pending: Colors.Yellow,
  approved: Colors.Green,
  denied: Colors.Red,
} as const;

export const myappCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('myapp')
    .setDescription('Check your latest whitelist application status')
    .setContexts(InteractionContextType.Guild),

  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    if (!interaction.guildId) {
      await interaction.editReply({
        content: TEXT.common.guildOnly,
      });
      return;
    }

    const app = getLatestApplication(interaction.guildId, interaction.user.id);
    if (!app) {
      await interaction.editReply({
        content: TEXT.myapp.none,
      });
      return;
    }

    const embed = new EmbedBuilder()
      .setTitle(TEXT.myapp.title(app.number))
      .setDescription(
        TEXT.myapp.body({
          charName: app.char_name,
          status: app.status,
          createdAt: app.created_at,
          reviewedAt: app.reviewed_at,
        }),
      )
      .setColor(STATUS_COLOR[app.status]);

    await interaction.editReply({
      embeds: [embed],
    });
  },
};
