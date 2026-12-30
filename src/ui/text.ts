export function formatDiscordTimestamp(isoUtc: string): string {
  const ms = Date.parse(isoUtc);
  const unixSeconds = Number.isNaN(ms) ? Math.floor(Date.now() / 1000) : Math.floor(ms / 1000);
  return `<t:${unixSeconds}:f>`;
}

export const TEXT = {
  common: {
    somethingWentWrong: 'Something went wrong',
    notAllowed: 'Not allowed',
    guildOnly: 'This command can only be used inside a server.',
    unknownCommand: (name: string) => `Unknown command: /${name}`,
  },

  config: {
    savedReviewChannel: (channelId: string) =>
      `Review channel set to <#${channelId}>.`,
    savedWhitelistRole: (roleId: string) =>
      `Whitelist role set to <@&${roleId}>.`,
    savedLogChannel: (channelId: string) =>
      `Log channel set to <#${channelId}>.`,
    savedCooldown: (hours: number) =>
      `Deny cooldown set to ${hours} hour(s).`,
  },

  validation: {
    missingReviewChannelConfig:
      'Review channel is not configured. An admin must run `/config review-channel` first.',
    missingReviewChannelServer:
      'Configured review channel no longer exists or is not a text channel. An admin must run `/config review-channel` to set a valid channel.',
    missingWhitelistRoleConfig:
      'Whitelist role is not configured. An admin must run `/config whitelist-role` first.',
    missingWhitelistRoleServer:
      'Configured whitelist role no longer exists on this server. An admin must run `/config whitelist-role` to set a valid role.',
    missingLogChannelServer:
      'Configured log channel no longer exists or is not a text channel. An admin should update it with `/config log-channel`.',
  },

  setup: {
    panelTitle: 'Whitelist Applications',
    panelDescription:
      'Click the **Apply** button below to submit a whitelist application for this server.',
    applyButtonLabel: 'Apply',
    panelPosted: 'Panel posted',
    cannotPostHere: 'Cannot post the panel in this channel.',
  },

  init: {
    missingPermissions: (missing: string[]) =>
      [
        'Cannot run `/init` because the bot is missing required permission(s):',
        ...missing.map((p) => `- **${p}** (grant in **Server Settings → Roles → Bot Role**)`),
      ].join('\n'),
    reusedRole: (roleId: string) => `Role: <@&${roleId}>`,
    createdRole: (roleId: string) => `Role: <@&${roleId}>`,
    movedBotRole: (roleName: string) =>
      `Moved bot role above **${roleName}**`,
    manualMoveBotRole: (botRoleName: string, whitelistRoleName: string) =>
      `Move **${botRoleName}** above **${whitelistRoleName}** in **Server Settings → Roles** so the bot can assign it to approved applicants.`,
    reusedChannel: (label: string, channelId: string) =>
      `${label} channel: <#${channelId}>`,
    adoptedChannel: (label: string, channelId: string) =>
      `${label} channel: <#${channelId}> (adopted existing channel)`,
    createdChannel: (label: string, channelId: string) =>
      `${label} channel: <#${channelId}>`,
    reusedPanel: (channelId: string, messageId: string) =>
      `Application panel in <#${channelId}> (updated message \`${messageId}\`)`,
    createdPanel: (channelId: string, messageId: string) =>
      `Application panel in <#${channelId}> (posted message \`${messageId}\`)`,
    summaryTitle: 'Gatehouse Initialization Summary',
    noChanges: 'No changes were needed — everything is already up to date.',
    summaryBody: (parts: {
      reused: string[];
      created: string[];
      manual: string[];
      changed: boolean;
    }) => {
      const formatList = (items: string[]) =>
        items.length > 0 ? items.map((i) => `- ${i}`).join('\n') : '- None';
      const sections = [
        `**Reused**\n${formatList(parts.reused)}`,
        `**Created**\n${formatList(parts.created)}`,
        `**Needs manual action**\n${formatList(parts.manual)}`,
      ];
      if (!parts.changed) {
        sections.unshift(TEXT.init.noChanges);
      }
      return sections.join('\n\n');
    },
  },

  modal: {
    title: 'Whitelist Application',
    charNameLabel: 'Character name',
    charNamePlaceholder: 'e.g. Arthur Pendelton',
    agesLabel: 'Age (IC) / Your age (OOC)',
    agesPlaceholder: 'e.g. 26 / 21',
    timezoneLabel: 'Timezone',
    timezonePlaceholder: 'e.g. UTC+2 / EST',
    experienceLabel: 'Experience (max 200 chars)',
    experiencePlaceholder: 'Previous roleplay experience',
    reasonLabel: 'Why join (max 300 chars)',
    reasonPlaceholder: 'Why do you want to join this server?',
  },

  apply: {
    alreadyPending:
      'You already have a pending whitelist application. Please wait for staff to review it.',
    alreadyApproved:
      'Your whitelist application has already been approved.',
    onCooldown: (hoursRemaining: number) =>
      `Your last application was denied recently. You can apply again in about ${hoursRemaining} hour(s).`,
    submitted: (applicationId: number) =>
      `Your whitelist application (#${applicationId}) has been submitted for review.`,
    reviewTitle: (applicationId: number) =>
      `Whitelist Application #${applicationId}`,
    approveButtonLabel: 'Approve',
    denyButtonLabel: 'Deny',
  },

  review: {
    applicationNotFound: 'Application not found.',
    alreadyReviewed: (status: string) =>
      `This application has already been ${status}.`,
    approvedStatus: (reviewerTag: string, reviewedAt: string) =>
      `Approved by ${reviewerTag} (${formatDiscordTimestamp(reviewedAt)})`,
    deniedStatus: (reviewerTag: string, reviewedAt: string) =>
      `Denied by ${reviewerTag} (${formatDiscordTimestamp(reviewedAt)})`,
    approvedReply: (applicationId: number) =>
      `Application #${applicationId} approved.`,
    deniedReply: (applicationId: number) =>
      `Application #${applicationId} denied.`,
    dmApproved: (guildName: string, applicationNumber: number, reviewedAt: string) =>
      `Your whitelist application (#${applicationNumber}) for **${guildName}** has been **approved** on ${formatDiscordTimestamp(reviewedAt)}! Welcome!`,
    dmDenied: (
      guildName: string,
      applicationNumber: number,
      cooldownHours: number,
      reviewedAt: string,
    ) =>
      `Your whitelist application (#${applicationNumber}) for **${guildName}** was **denied** on ${formatDiscordTimestamp(reviewedAt)}. You may reapply after ${cooldownHours} hour(s).`,
    logApproved: (
      applicationNumber: number,
      userId: string,
      reviewerId: string,
      reviewedAt: string,
    ) =>
      `[APPROVED] Application #${applicationNumber} for <@${userId}> approved by <@${reviewerId}> at ${formatDiscordTimestamp(reviewedAt)}.`,
    logDenied: (
      applicationNumber: number,
      userId: string,
      reviewerId: string,
      reviewedAt: string,
    ) =>
      `[DENIED] Application #${applicationNumber} for <@${userId}> denied by <@${reviewerId}> at ${formatDiscordTimestamp(reviewedAt)}.`,
  },

  stats: {
    title: 'Whitelist Application Stats',
    empty: 'No applications have been submitted yet.',
    body: (s: {
      total: number;
      pending: number;
      approved: number;
      denied: number;
      approvalRate: string;
      avgReviewHours: string;
    }) =>
      [
        `**Total:** ${s.total}`,
        `**Pending:** ${s.pending}`,
        `**Approved:** ${s.approved}`,
        `**Denied:** ${s.denied}`,
        `**Approval rate:** ${s.approvalRate}`,
        `**Average review time:** ${s.avgReviewHours}`,
      ].join('\n'),
  },

  myapp: {
    none: 'You have not submitted any whitelist applications in this server yet.',
    title: (applicationId: number) => `Your Application (#${applicationId})`,
    body: (app: {
      charName: string;
      status: string;
      createdAt: string;
      reviewedAt: string | null;
    }) => {
      const lines = [
        `**Character:** ${app.charName}`,
        `**Status:** ${app.status}`,
        `**Submitted:** ${formatDiscordTimestamp(app.createdAt)}`,
      ];
      if (app.reviewedAt) {
        lines.push(`**Reviewed:** ${formatDiscordTimestamp(app.reviewedAt)}`);
      }
      return lines.join('\n');
    },
  },

  reset: {
    confirmRequired:
      'Reset cancelled. You must set `confirm: true` to delete all applications for this server.',
    done: (deletedCount: number) =>
      `Deleted ${deletedCount} application(s) for this server.`,
    logLine: (userId: string, resetAt: string, deletedCount: number) =>
      `[RESET] <@${userId}> reset all applications (${deletedCount} deleted) at ${formatDiscordTimestamp(resetAt)}.`,
  },
} as const;
