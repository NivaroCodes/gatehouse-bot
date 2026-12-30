import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  Colors,
  EmbedBuilder,
  MessageFlags,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  type ButtonInteraction,
  type ModalSubmitInteraction,
} from 'discord.js';
import { createApplication, getLatestApplication, getSettings } from '../db.js';
import { formatDiscordTimestamp, TEXT } from '../ui/text.js';
import { resolveRole, resolveTextChannel } from './guild-checks.js';

export const APPLY_MODAL_ID = 'gatehouse:apply_modal';
export const REVIEW_APPROVE_PREFIX = 'gatehouse:approve:';
export const REVIEW_DENY_PREFIX = 'gatehouse:deny:';

const FIELD_IDS = {
  charName: 'char_name',
  ages: 'ages',
  timezone: 'timezone',
  experience: 'experience',
  reason: 'reason',
} as const;

const EMBED_FIELD_VALUE_MAX = 1024;

function buildChunkedFields(
  name: string,
  value: string,
  inline = false,
): Array<{ name: string; value: string; inline: boolean }> {
  if (value.length <= EMBED_FIELD_VALUE_MAX) {
    return [{ name, value, inline }];
  }

  const fields: Array<{ name: string; value: string; inline: boolean }> = [];
  for (let i = 0; i < value.length; i += EMBED_FIELD_VALUE_MAX) {
    const partIndex = Math.floor(i / EMBED_FIELD_VALUE_MAX) + 1;
    fields.push({
      name: partIndex === 1 ? name : `${name} (${partIndex})`,
      value: value.slice(i, i + EMBED_FIELD_VALUE_MAX),
      inline: false,
    });
  }
  return fields;
}

function parseAges(raw: string): { icAge: string; oocAge: string } {
  const parts = raw
    .split(/[/,|]+/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length >= 2) {
    return { icAge: parts[0], oocAge: parts[1] };
  }
  const single = raw.trim();
  return { icAge: single, oocAge: single };
}

export async function handleApplyButton(
  interaction: ButtonInteraction,
): Promise<void> {
  const modal = new ModalBuilder()
    .setCustomId(APPLY_MODAL_ID)
    .setTitle(TEXT.modal.title);

  const charNameInput = new TextInputBuilder()
    .setCustomId(FIELD_IDS.charName)
    .setLabel(TEXT.modal.charNameLabel)
    .setPlaceholder(TEXT.modal.charNamePlaceholder)
    .setStyle(TextInputStyle.Short)
    .setMaxLength(100)
    .setRequired(true);

  const agesInput = new TextInputBuilder()
    .setCustomId(FIELD_IDS.ages)
    .setLabel(TEXT.modal.agesLabel)
    .setPlaceholder(TEXT.modal.agesPlaceholder)
    .setStyle(TextInputStyle.Short)
    .setMaxLength(32)
    .setRequired(true);

  const timezoneInput = new TextInputBuilder()
    .setCustomId(FIELD_IDS.timezone)
    .setLabel(TEXT.modal.timezoneLabel)
    .setPlaceholder(TEXT.modal.timezonePlaceholder)
    .setStyle(TextInputStyle.Short)
    .setMaxLength(50)
    .setRequired(true);

  const experienceInput = new TextInputBuilder()
    .setCustomId(FIELD_IDS.experience)
    .setLabel(TEXT.modal.experienceLabel)
    .setPlaceholder(TEXT.modal.experiencePlaceholder)
    .setStyle(TextInputStyle.Short)
    .setMaxLength(200)
    .setRequired(true);

  const reasonInput = new TextInputBuilder()
    .setCustomId(FIELD_IDS.reason)
    .setLabel(TEXT.modal.reasonLabel)
    .setPlaceholder(TEXT.modal.reasonPlaceholder)
    .setStyle(TextInputStyle.Short)
    .setMaxLength(300)
    .setRequired(true);

  modal.addComponents(
    new ActionRowBuilder<TextInputBuilder>().addComponents(charNameInput),
    new ActionRowBuilder<TextInputBuilder>().addComponents(agesInput),
    new ActionRowBuilder<TextInputBuilder>().addComponents(timezoneInput),
    new ActionRowBuilder<TextInputBuilder>().addComponents(experienceInput),
    new ActionRowBuilder<TextInputBuilder>().addComponents(reasonInput),
  );

  await interaction.showModal(modal);
}

export async function handleApplyModalSubmit(
  interaction: ModalSubmitInteraction,
): Promise<void> {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  if (!interaction.guild || !interaction.guildId) {
    await interaction.editReply({
      content: TEXT.common.guildOnly,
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

  const latest = getLatestApplication(interaction.guildId, interaction.user.id);
  if (latest) {
    if (latest.status === 'pending') {
      await interaction.editReply({
        content: TEXT.apply.alreadyPending,
      });
      return;
    }

    if (latest.status === 'approved') {
      await interaction.editReply({
        content: TEXT.apply.alreadyApproved,
      });
      return;
    }

    if (latest.status === 'denied' && latest.reviewed_at) {
      const cooldownMs = settings.deny_cooldown_hours * 60 * 60 * 1000;
      const elapsedMs = Date.now() - Date.parse(latest.reviewed_at);
      if (elapsedMs < cooldownMs) {
        const hoursRemaining = Math.max(
          1,
          Math.ceil((cooldownMs - elapsedMs) / (60 * 60 * 1000)),
        );
        await interaction.editReply({
          content: TEXT.apply.onCooldown(hoursRemaining),
        });
        return;
      }
    }
  }

  const charName = interaction.fields.getTextInputValue(FIELD_IDS.charName);
  const agesRaw = interaction.fields.getTextInputValue(FIELD_IDS.ages);
  const timezone = interaction.fields.getTextInputValue(FIELD_IDS.timezone);
  const experience = interaction.fields.getTextInputValue(FIELD_IDS.experience);
  const reason = interaction.fields.getTextInputValue(FIELD_IDS.reason);

  const { icAge, oocAge } = parseAges(agesRaw);

  console.log('[apply] field lengths & previews:', {
    charName: { length: charName.length, preview: charName.slice(0, 20) },
    icAge: { length: icAge.length, preview: icAge.slice(0, 20) },
    oocAge: { length: oocAge.length, preview: oocAge.slice(0, 20) },
    timezone: { length: timezone.length, preview: timezone.slice(0, 20) },
    experience: { length: experience.length, preview: experience.slice(0, 20) },
    reason: { length: reason.length, preview: reason.slice(0, 20) },
  });

  const {
    id: applicationId,
    number: applicationNumber,
    createdAt,
  } = createApplication({
    guildId: interaction.guildId,
    userId: interaction.user.id,
    username: interaction.user.tag,
    charName,
    icAge,
    oocAge,
    timezone,
    experience,
    reason,
  });

  const embed = new EmbedBuilder()
    .setTitle(TEXT.apply.reviewTitle(applicationNumber))
    .setColor(Colors.Yellow)
    .addFields(
      { name: 'Applicant', value: `<@${interaction.user.id}> (${interaction.user.tag})`, inline: false },
      ...buildChunkedFields('Character Name', charName, true),
      ...buildChunkedFields('Age (IC)', icAge, true),
      ...buildChunkedFields('Age (OOC)', oocAge, true),
      ...buildChunkedFields('Timezone', timezone, true),
      { name: 'Submitted', value: formatDiscordTimestamp(createdAt), inline: true },
      ...buildChunkedFields('Experience', experience, false),
      ...buildChunkedFields('Why Join', reason, false),
    );

  const buttons = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`${REVIEW_APPROVE_PREFIX}${applicationId}`)
      .setLabel(TEXT.apply.approveButtonLabel)
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId(`${REVIEW_DENY_PREFIX}${applicationId}`)
      .setLabel(TEXT.apply.denyButtonLabel)
      .setStyle(ButtonStyle.Danger),
  );

  await reviewChannel.send({
    content: `<@${interaction.user.id}>`,
    embeds: [embed],
    components: [buttons],
  });

  await interaction.editReply({
    content: TEXT.apply.submitted(applicationNumber),
  });
}
