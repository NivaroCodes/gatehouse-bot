import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  Colors,
  EmbedBuilder,
  MessageFlags,
  PermissionFlagsBits,
  type ButtonInteraction,
} from 'discord.js';
import {
  getApplicationById,
  getSettings,
  updateApplicationReview,
} from '../db.js';
import { TEXT } from '../ui/text.js';
import { REVIEW_APPROVE_PREFIX, REVIEW_DENY_PREFIX } from './apply.js';
import { resolveRole, resolveTextChannel } from './guild-checks.js';

export async function handleReviewButton(
  interaction: ButtonInteraction,
  action: 'approve' | 'deny',
  applicationId: number,
): Promise<void> {
  await interaction.deferUpdate();

  if (!interaction.guild || !interaction.guildId) {
    await interaction.followUp({
      content: TEXT.common.guildOnly,
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
    await interaction.followUp({
      content: TEXT.common.notAllowed,
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  const app = getApplicationById(applicationId, interaction.guildId);
  if (!app) {
    await interaction.followUp({
      content: TEXT.review.applicationNotFound,
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  if (app.status !== 'pending') {
    await interaction.followUp({
      content: TEXT.review.alreadyReviewed(app.status),
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  const settings = getSettings(interaction.guildId);

  if (action === 'approve') {
    if (!settings.whitelist_role_id) {
      await interaction.followUp({
        content: TEXT.validation.missingWhitelistRoleConfig,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const role = await resolveRole(interaction.guild, settings.whitelist_role_id);
    if (!role) {
      await interaction.followUp({
        content: TEXT.validation.missingWhitelistRoleServer,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    try {
      const member = await interaction.guild.members.fetch(app.user_id);
      await member.roles.add(role.id);
    } catch (error) {
      console.error(
        `Failed to add whitelist role ${role.id} to user ${app.user_id}:`,
        error,
      );
    }
  }

  const newStatus = action === 'approve' ? 'approved' : 'denied';
  const reviewedAt = updateApplicationReview(
    applicationId,
    interaction.guildId,
    newStatus,
    interaction.user.id,
  );
  if (!reviewedAt) {
    await interaction.followUp({
      content: TEXT.review.alreadyReviewed(app.status),
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  const statusLine =
    action === 'approve'
      ? TEXT.review.approvedStatus(interaction.user.tag, reviewedAt)
      : TEXT.review.deniedStatus(interaction.user.tag, reviewedAt);

  const existingEmbed = interaction.message.embeds[0];
  const updatedEmbed = existingEmbed
    ? EmbedBuilder.from(existingEmbed)
    : new EmbedBuilder().setTitle(TEXT.apply.reviewTitle(app.number));

  updatedEmbed
    .setColor(action === 'approve' ? Colors.Green : Colors.Red)
    .addFields({ name: 'Decision', value: statusLine, inline: false });

  const disabledButtons = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`${REVIEW_APPROVE_PREFIX}${applicationId}`)
      .setLabel(TEXT.apply.approveButtonLabel)
      .setStyle(ButtonStyle.Success)
      .setDisabled(true),
    new ButtonBuilder()
      .setCustomId(`${REVIEW_DENY_PREFIX}${applicationId}`)
      .setLabel(TEXT.apply.denyButtonLabel)
      .setStyle(ButtonStyle.Danger)
      .setDisabled(true),
  );

  await interaction.editReply({
    embeds: [updatedEmbed],
    components: [disabledButtons],
  });

  try {
    const applicant = await interaction.client.users.fetch(app.user_id);
    const dmText =
      action === 'approve'
        ? TEXT.review.dmApproved(interaction.guild.name, app.number, reviewedAt)
        : TEXT.review.dmDenied(
            interaction.guild.name,
            app.number,
            settings.deny_cooldown_hours,
            reviewedAt,
          );
    await applicant.send(dmText);
  } catch (error) {
    console.error(`Failed to DM applicant ${app.user_id}:`, error);
  }

  if (settings.log_channel_id) {
    const logChannel = await resolveTextChannel(
      interaction.guild,
      settings.log_channel_id,
    );
    if (logChannel) {
      const logLine =
        action === 'approve'
          ? TEXT.review.logApproved(
              app.number,
              app.user_id,
              interaction.user.id,
              reviewedAt,
            )
          : TEXT.review.logDenied(
              app.number,
              app.user_id,
              interaction.user.id,
              reviewedAt,
            );
      await logChannel.send(logLine).catch((error) => {
        console.error(
          `Failed to write to log channel ${settings.log_channel_id}:`,
          error,
        );
      });
    } else {
      console.warn(
        `Configured log channel ${settings.log_channel_id} no longer exists in guild ${interaction.guildId}.`,
      );
      await interaction
        .followUp({
          content: TEXT.validation.missingLogChannelServer,
          flags: MessageFlags.Ephemeral,
        })
        .catch(() => undefined);
    }
  }
}
