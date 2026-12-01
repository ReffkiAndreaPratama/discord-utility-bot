import {
  Client,
  Message,
  GuildMember,
  EmbedBuilder,
  TextChannel,
  Role,
  PartialGuildMember,
} from 'discord.js';
import { config } from '../config.js';
import { readDB, writeDB } from '../utils/db.js';

interface GuildWelcomeConfig {
  channelId?: string;
  message?: string;
  embed?: boolean;
  goodbyeChannelId?: string;
  goodbyeMessage?: string;
  joinRoleId?: string;
}

type WelcomeDB = Record<string, GuildWelcomeConfig>;

const DB_FILE = 'welcome.json';

function getGuildCfg(guildId: string): GuildWelcomeConfig {
  const db = readDB<WelcomeDB>(DB_FILE, {});
  return db[guildId] ?? {};
}

function saveGuildCfg(guildId: string, cfg: GuildWelcomeConfig): void {
  const db = readDB<WelcomeDB>(DB_FILE, {});
  db[guildId] = cfg;
  writeDB(DB_FILE, db);
}

function buildMessage(
  template: string,
  member: GuildMember,
): string {
  return template
    .replace(/{user}/g, `<@${member.id}>`)
    .replace(/{server}/g, member.guild.name)
    .replace(/{count}/g, String(member.guild.memberCount));
}

export async function handleWelcome(message: Message, args: string[]): Promise<void> {
  if (!message.guild) return;
  if (!message.member?.permissions.has('ManageGuild')) {
    await message.reply('❌ Kamu butuh izin **Manage Server**.');
    return;
  }

  const sub = args[0]?.toLowerCase();
  const guildId = message.guild.id;
  const cfg = getGuildCfg(guildId);

  if (sub === 'set') {
    const channel = message.mentions.channels.first() as TextChannel | undefined;
    if (!channel) { await message.reply('❌ Sebutkan channel: `?welcome set #channel`'); return; }
    cfg.channelId = channel.id;
    saveGuildCfg(guildId, cfg);
    await message.reply(`✅ Welcome channel diset ke ${channel}`);

  } else if (sub === 'message') {
    const text = args.slice(1).join(' ');
    if (!text) { await message.reply('❌ Masukkan pesan. Contoh: `?welcome message Halo {user}!`'); return; }
    cfg.message = text;
    saveGuildCfg(guildId, cfg);
    await message.reply(`✅ Welcome message diset: \`${text}\``);

  } else if (sub === 'embed') {
    const val = args[1]?.toLowerCase();
    if (val !== 'on' && val !== 'off') { await message.reply('❌ Gunakan `on` atau `off`'); return; }
    cfg.embed = val === 'on';
    saveGuildCfg(guildId, cfg);
    await message.reply(`✅ Welcome embed **${val}**`);

  } else if (sub === 'test') {
    const member = message.member as GuildMember;
    await sendWelcome(member, cfg, message.channel as TextChannel);

  } else {
    await message.reply(
      '**Welcome Commands:**\n' +
      '`?welcome set #channel` — set channel\n' +
      '`?welcome message [teks]` — custom message ({user} {server} {count})\n' +
      '`?welcome embed on/off` — toggle embed\n' +
      '`?welcome test` — preview',
    );
  }
}

export async function handleGoodbye(message: Message, args: string[]): Promise<void> {
  if (!message.guild) return;
  if (!message.member?.permissions.has('ManageGuild')) {
    await message.reply('❌ Kamu butuh izin **Manage Server**.');
    return;
  }

  const guildId = message.guild.id;
  const cfg = getGuildCfg(guildId);
  const channel = message.mentions.channels.first() as TextChannel | undefined;
  if (!channel) { await message.reply('❌ `?goodbye set #channel [pesan]`'); return; }
  cfg.goodbyeChannelId = channel.id;
  const msgText = args.slice(2).join(' ');
  if (msgText) cfg.goodbyeMessage = msgText;
  saveGuildCfg(guildId, cfg);
  await message.reply(`✅ Goodbye channel diset ke ${channel}${msgText ? ` dengan pesan: \`${msgText}\`` : ''}`);
}

export async function handleJoinRole(message: Message, args: string[]): Promise<void> {
  if (!message.guild) return;
  if (!message.member?.permissions.has('ManageGuild')) {
    await message.reply('❌ Kamu butuh izin **Manage Server**.');
    return;
  }

  const role = message.mentions.roles.first() as Role | undefined;
  if (!role) { await message.reply('❌ `?joinrole @role`'); return; }
  const guildId = message.guild.id;
  const cfg = getGuildCfg(guildId);
  cfg.joinRoleId = role.id;
  saveGuildCfg(guildId, cfg);
  await message.reply(`✅ Join role diset ke **${role.name}**`);
}

async function sendWelcome(
  member: GuildMember,
  cfg: GuildWelcomeConfig,
  overrideChannel?: TextChannel,
): Promise<void> {
  const channelId = overrideChannel ? overrideChannel.id : cfg.channelId;
  if (!channelId) return;

  const channel = (overrideChannel ?? (await member.guild.channels.fetch(channelId))) as TextChannel | null;
  if (!channel) return;

  const text = buildMessage(
    cfg.message ?? `Selamat datang {user} di **{server}**! Kamu adalah member ke-{count}. 🎉`,
    member,
  );

  if (cfg.embed) {
    const embed = new EmbedBuilder()
      .setColor(config.embedColor)
      .setTitle('👋 Selamat Datang!')
      .setDescription(text)
      .setThumbnail(member.user.displayAvatarURL())
      .setTimestamp();
    await channel.send({ embeds: [embed] });
  } else {
    await channel.send(text);
  }
}

export function registerWelcomeEvents(client: Client): void {
  client.on('guildMemberAdd', async (member: GuildMember) => {
    const cfg = getGuildCfg(member.guild.id);

    // Welcome message
    await sendWelcome(member, cfg);

    // Join role
    if (cfg.joinRoleId) {
      try {
        const role = await member.guild.roles.fetch(cfg.joinRoleId);
        if (role) await member.roles.add(role);
      } catch (err) {
        console.error('joinrole error:', err);
      }
    }
  });

  client.on('guildMemberRemove', async (member: GuildMember | PartialGuildMember) => {
    const cfg = getGuildCfg(member.guild.id);
    if (!cfg.goodbyeChannelId) return;
    try {
      const channel = await member.guild.channels.fetch(cfg.goodbyeChannelId) as TextChannel | null;
      if (!channel) return;
      const text = (cfg.goodbyeMessage ?? `**{user}** telah meninggalkan server.`)
        .replace(/{user}/g, member.user?.username ?? 'Unknown')
        .replace(/{server}/g, member.guild.name)
        .replace(/{count}/g, String(member.guild.memberCount));
      await channel.send(text);
    } catch (err) {
      console.error('guildMemberRemove error:', err);
    }
  });
}
