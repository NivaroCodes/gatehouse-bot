import type { Guild, GuildTextBasedChannel, Role } from 'discord.js';

export async function resolveTextChannel(
  guild: Guild,
  channelId: string,
): Promise<GuildTextBasedChannel | null> {
  const channel = await guild.channels.fetch(channelId).catch(() => null);
  if (!channel || !channel.isTextBased() || channel.isDMBased()) {
    return null;
  }
  return channel;
}

export async function resolveRole(guild: Guild, roleId: string): Promise<Role | null> {
  return guild.roles.fetch(roleId).catch(() => null);
}
