import {
  Client,
  Message,
  Guild,
  ChannelType,
  VoiceChannel,
  CategoryChannel,
  GuildMember,
  Status,
} from 'discord.js';
import { readDB, writeDB } from '../utils/db.js';

interface StatsChannels {
  categoryId: string;
  membersId: string;
  onlineId: string;
  botsId: string;
  boostsId: string;
}

type StatsDB = Record<string, StatsChannels>; // guildId → StatsChannels

const DB_FILE = 'stats.json';
function getDB(): StatsDB { return readDB<StatsDB>(DB_FILE, {}); }
function saveDB(db: StatsDB): void { writeDB(DB_FILE, db); }

const INTERVALS: Map<string, ReturnType<typeof setInterval>> = new Map();

async function updateStats(guild: Guild, channels: StatsChannels): Promise<void> {
  try {
    await guild.members.fetch(); // ensure cache is populated

    const allMembers = guild.members.cache;
    const totalMembers = allMembers.filter(m => !m.user.bot).size;
    const totalBots = allMembers.filter(m => m.user.bot).size;
    const onlineCount = allMembers.filter(
      m => !m.user.bot && m.presence?.status !== undefined && m.presence.status !== 'offline',
    ).size;
    const boostCount = guild.premiumSubscriptionCount ?? 0;

    const setName = async (channelId: string, name: string) => {
      try {
        const ch = await guild.channels.fetch(channelId) as VoiceChannel | null;
        if (ch && ch.name !== name) await ch.setName(name);
      } catch {}
    };

    await setName(channels.membersId, `👥 Members: ${totalMembers}`);
    await setName(channels.onlineId, `🟢 Online: ${onlineCount}`);
    await setName(channels.botsId, `🤖 Bots: ${totalBots}`);
    await setName(channels.boostsId, `💎 Boosts: ${boostCount}`);
  } catch (err) {
    console.error('updateStats error:', err);
  }
}

export async function handleStats(message: Message, args: string[]): Promise<void> {
  if (!message.guild || !message.member) return;
  if (!message.member.permissions.has('ManageChannels')) {
    await message.reply('❌ Kamu butuh izin **Manage Channels**.');
    return;
  }

  const sub = args[0]?.toLowerCase();

  if (sub === 'setup') {
    const guild = message.guild;
    const db = getDB();

    if (db[guild.id]) {
      await message.reply('⚠️ Stats channels sudah ada. Gunakan `?stats remove` dulu.');
      return;
    }

    await message.reply('⏳ Membuat stats channels...');

    const category = await guild.channels.create({
      name: '📊 Server Stats',
      type: ChannelType.GuildCategory,
    }) as CategoryChannel;

    const makeVC = async (name: string) => {
      return await guild.channels.create({
        name,
        type: ChannelType.GuildVoice,
        parent: category.id,
        permissionOverwrites: [
          {
            id: guild.roles.everyone,
            deny: ['Connect'],
          },
        ],
      }) as VoiceChannel;
    };

    const membersVC = await makeVC('👥 Members: ...');
    const onlineVC  = await makeVC('🟢 Online: ...');
    const botsVC    = await makeVC('🤖 Bots: ...');
    const boostsVC  = await makeVC('💎 Boosts: ...');

    const channels: StatsChannels = {
      categoryId: category.id,
      membersId:  membersVC.id,
      onlineId:   onlineVC.id,
      botsId:     botsVC.id,
      boostsId:   boostsVC.id,
    };

    db[guild.id] = channels;
    saveDB(db);

    await updateStats(guild, channels);
    startInterval(guild, channels);

    await message.reply('✅ Stats channels dibuat dan akan update tiap 10 menit!');

  } else if (sub === 'remove') {
    const guild = message.guild;
    const db = getDB();
    const channels = db[guild.id];
    if (!channels) { await message.reply('❌ Stats channels tidak ditemukan.'); return; }

    const ids = [channels.membersId, channels.onlineId, channels.botsId, channels.boostsId, channels.categoryId];
    for (const id of ids) {
      try {
        const ch = await guild.channels.fetch(id);
        if (ch) await ch.delete('Stats removed');
      } catch {}
    }

    delete db[guild.id];
    saveDB(db);

    const interval = INTERVALS.get(guild.id);
    if (interval) { clearInterval(interval); INTERVALS.delete(guild.id); }

    await message.reply('✅ Stats channels dihapus.');

  } else {
    await message.reply(
      '**Stats Commands:**\n' +
      '`?stats setup` — buat stats VC channels\n' +
      '`?stats remove` — hapus stats channels',
    );
  }
}

function startInterval(guild: Guild, channels: StatsChannels): void {
  if (INTERVALS.has(guild.id)) clearInterval(INTERVALS.get(guild.id)!);
  const interval = setInterval(() => updateStats(guild, channels), 10 * 60 * 1000);
  INTERVALS.set(guild.id, interval);
}

export function rescheduleStats(client: Client): void {
  const db = getDB();
  for (const [guildId, channels] of Object.entries(db)) {
    client.guilds.fetch(guildId).then(guild => {
      startInterval(guild, channels);
    }).catch(() => null);
  }
}
