import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  Colors,
  EmbedBuilder,
} from 'discord.js';
import { TEXT } from './text.js';

export const APPLY_BUTTON_ID = 'gatehouse:apply';

export function buildPanelPayload() {
  const embed = new EmbedBuilder()
    .setTitle(TEXT.setup.panelTitle)
    .setDescription(TEXT.setup.panelDescription)
    .setColor(Colors.Blurple);

  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(APPLY_BUTTON_ID)
      .setLabel(TEXT.setup.applyButtonLabel)
      .setStyle(ButtonStyle.Primary),
  );

  return { embeds: [embed], components: [row] };
}
