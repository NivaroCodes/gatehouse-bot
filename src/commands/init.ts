import {
  ChannelType,
  Colors,
  EmbedBuilder,
  InteractionContextType,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
  type Collection,
  type Guild,
  type NonThreadGuildBasedChannel,
  type TextChannel,
} from 'discord.js';
import { getSettings, saveInitSettings } from '../db.js';
import { buildPanelPayload } from '../ui/panel.js';
import { TEXT } from '../ui/text.js';
import type { SlashCommand } from './types.js';

const REQUIRED_BOT_PERMISSIONS = [
  { flag: PermissionFlagsBits.ManageRoles, name: 'Manage Roles' },
  { flag: PermissionFlagsBits.ManageChannels, name: 'Manage Channels' },
  { flag: PermissionFlagsBits.ViewChannel, name: 'View Channels' },
  { flag: PermissionFlagsBits.SendMessages, name: 'Send Messages' },
  { flag: PermissionFlagsBits.EmbedLinks, name: 'Embed Links' },
] as const;

async function ensureTextChannel(params: {
  guild: Guild;
  channels: Collection<string, NonThreadGuildBasedChannel | null>;
  savedId: string | null;
  defaultName: string;
  label: string;
  reused: string[];
  created: string[];
}): Promise<{ channel: TextChannel; changed: boolean }> {
  const { guild, channels, savedId, defaultName, label, reused, created } = params;

  if (savedId) {
    const saved = channels.get(savedId);
    if (saved && saved.type === ChannelType.GuildText) {
      reused.push(TEXT.init.reusedChannel(label, saved.id));
      return { channel: saved, changed: false };
    }
  }

  const existingByName = channels.find(
    (ch): ch is TextChannel =>
      ch !== null &&
      ch.type === ChannelType.GuildText &&
      ch.name.toLowerCase() === defaultName.toLowerCase(),
  );

  if (existingByName) {
    reused.push(TEXT.init.adoptedChannel(label, existingByName.id));
    return { channel: existingByName, changed: true };
  }

  const createdChannel = await guild.channels.create({
    name: defaultName,
    type: ChannelType.GuildText,
    reason: 'Gatehouse /init',
  });
  created.push(TEXT.init.createdChannel(label, createdChannel.id));
  return { channel: createdChannel, changed: true };
}

export const initCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('init')
    .setDescription('Idempotently initialize or repair Gatehouse roles, channels, and panel')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .setContexts(InteractionContextType.Guild),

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

    const guild = interaction.guild;

    // 1. Read state first (permissions, roles, channels, DB settings)
    const botMember = await guild.members.fetchMe();
    const missingPerms = REQUIRED_BOT_PERMISSIONS.filter(
      (p) => !botMember.permissions.has(p.flag),
    ).map((p) => p.name);

    if (missingPerms.length > 0) {
      await interaction.editReply({
        content: TEXT.init.missingPermissions(missingPerms),
      });
      return;
    }

    const [roles, channels] = await Promise.all([
      guild.roles.fetch(),
      guild.channels.fetch(),
    ]);
    const settings = getSettings(guild.id);

    const reused: string[] = [];
    const created: string[] = [];
    const manual: string[] = [];
    let changed = false;

    // 2. Role: find "Whitelisted" case-insensitively, or create it
    let whitelistRole = roles.find(
      (r) => r.name.toLowerCase() === 'whitelisted',
    );
    if (whitelistRole) {
      reused.push(TEXT.init.reusedRole(whitelistRole.id));
      if (settings.whitelist_role_id !== whitelistRole.id) {
        changed = true;
      }
    } else {
      whitelistRole = await guild.roles.create({
        name: 'Whitelisted',
        reason: 'Gatehouse /init',
      });
      created.push(TEXT.init.createdRole(whitelistRole.id));
      changed = true;
    }

    // 3. Role position: ensure bot's highest role is above Whitelisted
    if (botMember.roles.highest.position <= whitelistRole.position) {
      try {
        await botMember.roles.highest.setPosition(whitelistRole.position + 1);
        created.push(TEXT.init.movedBotRole(whitelistRole.name));
        changed = true;
      } catch {
        manual.push(
          TEXT.init.manualMoveBotRole(
            botMember.roles.highest.name,
            whitelistRole.name,
          ),
        );
      }
    }

    // 4. Channels: applications and log (check saved ID -> adopt by name -> create)
    const applicationsResult = await ensureTextChannel({
      guild,
      channels,
      savedId: settings.review_channel_id,
      defaultName: 'applications',
      label: 'Applications',
      reused,
      created,
    });
    if (applicationsResult.changed) {
      changed = true;
    }

    const logResult = await ensureTextChannel({
      guild,
      channels,
      savedId: settings.log_channel_id,
      defaultName: 'log',
      label: 'Log',
      reused,
      created,
    });
    if (logResult.changed) {
      changed = true;
    }

    // 5. Panel: edit existing panel_message_id if present, otherwise post a new one
    let panelMessageId = settings.panel_message_id;
    const existingPanel = panelMessageId
      ? await applicationsResult.channel.messages
          .fetch(panelMessageId)
          .catch(() => null)
      : null;

    const panelPayload = buildPanelPayload();
    if (existingPanel) {
      await existingPanel.edit(panelPayload);
      reused.push(
        TEXT.init.reusedPanel(applicationsResult.channel.id, existingPanel.id),
      );
    } else {
      const posted = await applicationsResult.channel.send(panelPayload);
      panelMessageId = posted.id;
      created.push(
        TEXT.init.createdPanel(applicationsResult.channel.id, posted.id),
      );
      changed = true;
    }

    // 6. Persist settings via UPSERT
    saveInitSettings({
      guildId: guild.id,
      reviewChannelId: applicationsResult.channel.id,
      whitelistRoleId: whitelistRole.id,
      logChannelId: logResult.channel.id,
      panelMessageId,
    });

    // 7. Reply ephemerally with 3-part summary
    const summaryEmbed = new EmbedBuilder()
      .setTitle(TEXT.init.summaryTitle)
      .setDescription(
        TEXT.init.summaryBody({ reused, created, manual, changed }),
      )
      .setColor(manual.length > 0 ? Colors.Yellow : Colors.Green);

    await interaction.editReply({ embeds: [summaryEmbed] });
  },
};
