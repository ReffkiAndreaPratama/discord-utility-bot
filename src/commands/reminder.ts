import {
  Client,
  Message,
  EmbedBuilder,
  TextChannel,
} from 'discord.js';
import { config } from '../config.js';
import { readDB, writeDB } from '../utils/db.js';
import { parseDuration, formatDuration } from '../utils/format.js';

interface Reminder {
  id: string;
  userId: string;
  guildId: string;
  channelId?: string;   // if set, send to channel; otherwise DM
  message: string;
  fireAt: number;
  done: boolean;
}

type ReminderDB = Record<string, Reminder>; // id → Reminder

const DB_FILE = 'reminders.json';

function getDB(): ReminderDB { return readDB<ReminderDB>(DB_FILE, {}); }
function saveDB(db: ReminderDB): void { writeDB(DB_FILE, db); }

function generateId(): string {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

let clientRef: Client;

function scheduleReminder(reminder: Reminder): void {
  const delay = reminder.fireAt - Date.now();
  if (delay <= 0) {
    fireReminder(reminder);
    return;
  }
  setTimeout(() => fireReminder(reminder), delay);
}

async function fireReminder(reminder: Reminder): Promise<void> {
  const db = getDB();
  if (!db[reminder.id] || db[reminder.id].done) return;

  db[reminder.id].done = true;
  saveDB(db);

  try {
    if (reminder.channelId) {
      const channel = await clientRef.channels.fetch(reminder.channelId) as TextChannel;
      const embed = new EmbedBuilder()
        .setColor(config.embedColor)
        .setTitle('⏰ Reminder!')
        .setDescription(`<@${reminder.userId}> ${reminder.message}`)
        .setTimestamp();
      await channel.send({ embeds: [embed] });
    } else {
      const user = await clientRef.users.fetch(reminder.userId);
      const embed = new EmbedBuilder()
        .setColor(config.embedColor)
        .setTitle('⏰ Reminder!')
        .setDescription(reminder.message)
        .setTimestamp();
      await user.send({ embeds: [embed] });
    }
  } catch (err) {
    console.error('fireReminder error:', err);
  }
}

export function rescheduleReminders(client: Client): void {
  clientRef = client;
  const db = getDB();
  for (const reminder of Object.values(db)) {
    if (!reminder.done) {
      scheduleReminder(reminder);
    }
  }
}

export async function handleRemind(message: Message, args: string[]): Promise<void> {
  if (!message.guild) return;
  clientRef = message.client;

  // ?remind channel [durasi] [pesan]
  if (args[0]?.toLowerCase() === 'channel') {
    const durationStr = args[1];
    const reminderMsg = args.slice(2).join(' ');
    if (!durationStr || !reminderMsg) {
      await message.reply('❌ Format: `?remind channel [durasi] [pesan]`\nContoh: `?remind channel 30m Rapat mulai!`');
      return;
    }
    const ms = parseDuration(durationStr);
    if (!ms) { await message.reply('❌ Durasi tidak valid. Contoh: `30s` `10m` `2h` `1d` `1w`'); return; }

    const id = generateId();
    const fireAt = Date.now() + ms;
    const reminder: Reminder = {
      id,
      userId: message.author.id,
      guildId: message.guild.id,
      channelId: message.channel.id,
      message: reminderMsg,
      fireAt,
      done: false,
    };

    const db = getDB();
    db[id] = reminder;
    saveDB(db);
    scheduleReminder(reminder);

    const embed = new EmbedBuilder()
      .setColor(config.embedColor)
      .setTitle('⏰ Reminder Dibuat')
      .addFields(
        { name: 'Pesan', value: reminderMsg },
        { name: 'Waktu', value: `<t:${Math.floor(fireAt / 1000)}:R>` },
        { name: 'Lokasi', value: `<#${message.channel.id}>` },
        { name: 'ID', value: id },
      );
    await message.reply({ embeds: [embed] });
    return;
  }

  // ?remind [durasi] [pesan]
  const durationStr = args[0];
  const reminderMsg = args.slice(1).join(' ');
  if (!durationStr || !reminderMsg) {
    await message.reply(
      '❌ Format: `?remind [durasi] [pesan]`\nContoh: `?remind 30m Minum air`\n' +
      'Gunakan: `?remind channel [durasi] [pesan]` untuk reminder di channel',
    );
    return;
  }
  const ms = parseDuration(durationStr);
  if (!ms) { await message.reply('❌ Durasi tidak valid. Contoh: `30s` `10m` `2h` `1d` `1w`'); return; }

  const id = generateId();
  const fireAt = Date.now() + ms;
  const reminder: Reminder = {
    id,
    userId: message.author.id,
    guildId: message.guild.id,
    message: reminderMsg,
    fireAt,
    done: false,
  };

  const db = getDB();
  db[id] = reminder;
  saveDB(db);
  scheduleReminder(reminder);

  const embed = new EmbedBuilder()
    .setColor(config.embedColor)
    .setTitle('⏰ Reminder Dibuat')
    .addFields(
      { name: 'Pesan', value: reminderMsg },
      { name: 'Waktu', value: `<t:${Math.floor(fireAt / 1000)}:R>` },
      { name: 'Lokasi', value: 'DM' },
      { name: 'ID', value: id },
    );
  await message.reply({ embeds: [embed] });
}

export async function handleReminders(message: Message): Promise<void> {
  const db = getDB();
  const myReminders = Object.values(db).filter(
    r => r.userId === message.author.id && !r.done && r.fireAt > Date.now(),
  );

  if (myReminders.length === 0) {
    await message.reply('📭 Kamu tidak punya reminder aktif.');
    return;
  }

  const embed = new EmbedBuilder()
    .setColor(config.embedColor)
    .setTitle('⏰ Reminder Aktifmu')
    .setDescription(
      myReminders
        .sort((a, b) => a.fireAt - b.fireAt)
        .map(r => `**[${r.id}]** ${r.message}\n↳ <t:${Math.floor(r.fireAt / 1000)}:R> ${r.channelId ? `di <#${r.channelId}>` : '(DM)'}`)
        .join('\n\n'),
    );

  await message.reply({ embeds: [embed] });
}

export async function handleCancelRemind(message: Message, args: string[]): Promise<void> {
  const id = args[0]?.toUpperCase();
  if (!id) { await message.reply('❌ `?cancelremind [id]`'); return; }

  const db = getDB();
  const reminder = db[id];
  if (!reminder) { await message.reply('❌ Reminder tidak ditemukan.'); return; }
  if (reminder.userId !== message.author.id) { await message.reply('❌ Itu bukan remindermu.'); return; }
  if (reminder.done) { await message.reply('❌ Reminder sudah selesai atau dibatalkan.'); return; }

  db[id].done = true;
  saveDB(db);
  await message.reply(`✅ Reminder **[${id}]** dibatalkan.`);
}
