import { MessageFlags, SlashCommandBuilder } from 'discord.js';
import type { SlashCommand } from './types.js';

export const pingCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('ping')
    .setDescription('Replies with pong'),

  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    await interaction.editReply('pong');
  },
};
