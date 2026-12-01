import {
  Client,
  Message,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ButtonInteraction,
  TextChannel,
} from 'discord.js';
import { config } from '../config.js';
import { readDB, writeDB } from '../utils/db.js';
import { parseDuration, formatDuration } from '../utils/format.js';

const NUMBER_EMOJIS = ['1️⃣','2️⃣','3️⃣','4️⃣','5️⃣','6️⃣','7️⃣','8️⃣','9️⃣','🔟'];

interface AnonPoll {
  messageId: string;
  channelId: string;
  guildId: string;
  question: string;
  options: string[];
  votes: Record<string, number>;   // userId → option index
  ended: boolean;
}

interface AdvPoll {
  messageId: string;
  channelId: string;
  guildId: string;
  question: string;
  options: string[];
  endsAt: number;
  ended: boolean;
}

interface PollDB {
  activePoll: Record<string, string>;    // channelId → messageId (basic)
  advPolls: Record<string, AdvPoll>;     // messageId → AdvPoll
  anonPolls: Record<string, AnonPoll>;   // messageId → AnonPoll
}

const DB_FILE = 'polls.json';
function getDB(): PollDB { return readDB<PollDB>(DB_FILE, { activePoll: {}, advPolls: {}, anonPolls: {} }); }
function saveDB(db: PollDB): void { writeDB(DB_FILE, db); }

// ── ?poll ─────────────────────────────────────────────────────────────────────
export async function handlePoll(message: Message, args: string[]): Promise<void> {
  const raw = args.join(' ');
  const parts = raw.split('|').map(s => s.trim()).filter(Boolean);
  if (parts.length < 3) {
    await message.reply('❌ Format: `?poll [pertanyaan] | [opsi1] | [opsi2] ...` (min 2 opsi)');
    return;
  }

  const [question, ...options] = parts;
  if (options.length > 10) { await message.reply('❌ Maksimal 10 opsi.'); return; }

  const description = options
    .map((opt, i) => `${NUMBER_EMOJIS[i]} ${opt}`)
    .join('\n');

  const embed = new EmbedBuilder()
    .setColor(config.embedColor)
    .setTitle('📊 ' + question)
    .setDescription(description)
    .setFooter({ text: `Poll oleh ${message.author.tag}` })
    .setTimestamp();

  const ch = message.channel as TextChannel;
  const pollMsg = await ch.send({ embeds: [embed] });
  for (let i = 0; i < options.length; i++) {
    await pollMsg.react(NUMBER_EMOJIS[i]);
  }

  const db = getDB();
  db.activePoll[message.channel.id] = pollMsg.id;
  saveDB(db);

  await message.delete().catch(() => null);
}

// ── ?advpoll ──────────────────────────────────────────────────────────────────
export async function handleAdvPoll(message: Message, args: string[]): Promise<void> {
  const raw = args.join(' ');
  const parts = raw.split('|').map(s => s.trim()).filter(Boolean);
  if (parts.length < 4) {
    await message.reply('❌ Format: `?advpoll [pertanyaan] | [opsi1] | [opsi2] | [durasi]`');
    return;
  }

  const durationStr = parts[parts.length - 1];
  const ms = parseDuration(durationStr);
  if (!ms) { await message.reply('❌ Durasi tidak valid. Contoh: `30m`, `2h`, `1d`'); return; }

  const question = parts[0];
  const options = parts.slice(1, -1);
  if (options.length < 2) { await message.reply('❌ Minimal 2 opsi.'); return; }
  if (options.length > 10) { await message.reply('❌ Maksimal 10 opsi.'); return; }

  const endsAt = Date.now() + ms;
  const description = options.map((opt, i) => `${NUMBER_EMOJIS[i]} ${opt}`).join('\n');

  const embed = new EmbedBuilder()
    .setColor(config.embedColor)
    .setTitle('📊 ' + question)
    .setDescription(description)
    .addFields({ name: '⏰ Berakhir', value: `<t:${Math.floor(endsAt / 1000)}:R>` })
    .setFooter({ text: `Poll oleh ${message.author.tag}` })
    .setTimestamp();

  const advCh = message.channel as TextChannel;
  const pollMsg = await advCh.send({ embeds: [embed] });
  for (let i = 0; i < options.length; i++) {
    await pollMsg.react(NUMBER_EMOJIS[i]);
  }

  const db = getDB();
  db.advPolls[pollMsg.id] = {
    messageId: pollMsg.id,
    channelId: message.channel.id,
    guildId: message.guild!.id,
    question,
    options,
    endsAt,
    ended: false,
  };
  db.activePoll[message.channel.id] = pollMsg.id;
  saveDB(db);

  await message.delete().catch(() => null);

  setTimeout(() => endAdvPoll(pollMsg.id, message.client), ms);
}

export async function endAdvPoll(messageId: string, client: Client): Promise<void> {
  const db = getDB();
  const poll = db.advPolls[messageId];
  if (!poll || poll.ended) return;

  poll.ended = true;
  saveDB(db);

  try {
    const channel = await client.channels.fetch(poll.channelId);
    if (!channel || !channel.isTextBased()) return;

    const msg = await (channel as any).messages.fetch(messageId);
    const updatedMsg = await (channel as any).messages.fetch(messageId);

    // Count reactions
    const results = poll.options.map((opt, i) => {
      const reaction = updatedMsg.reactions.cache.get(NUMBER_EMOJIS[i]);
      const count = (reaction?.count ?? 1) - 1; // subtract bot's own reaction
      return { opt, count };
    });

    const total = results.reduce((s, r) => s + r.count, 0);
    const resultText = results
      .sort((a, b) => b.count - a.count)
      .map((r, i) => {
        const pct = total > 0 ? Math.round((r.count / total) * 100) : 0;
        const bar = '█'.repeat(Math.round(pct / 10)) + '░'.repeat(10 - Math.round(pct / 10));
        return `${i === 0 ? '🏆' : `${i + 1}.`} **${r.opt}** — ${r.count} vote (${pct}%)\n\`${bar}\``;
      })
      .join('\n');

    const embed = new EmbedBuilder()
      .setColor(0x57f287)
      .setTitle('📊 Hasil Poll: ' + poll.question)
      .setDescription(resultText || 'Tidak ada vote.')
      .addFields({ name: 'Total Votes', value: String(total) })
      .setTimestamp();

    await (channel as any).send({ embeds: [embed] });
  } catch (err) {
    console.error('endAdvPoll error:', err);
  }
}

// ── ?anonpoll ─────────────────────────────────────────────────────────────────
export async function handleAnonPoll(message: Message, args: string[]): Promise<void> {
  const raw = args.join(' ');
  const parts = raw.split('|').map(s => s.trim()).filter(Boolean);
  if (parts.length < 3) {
    await message.reply('❌ Format: `?anonpoll [pertanyaan] | [opsi1] | [opsi2] ...`');
    return;
  }

  const [question, ...options] = parts;
  if (options.length < 2) { await message.reply('❌ Minimal 2 opsi.'); return; }
  if (options.length > 5) { await message.reply('❌ Maksimal 5 opsi untuk anon poll.'); return; }

  const rows = buildAnonButtons(options, false);

  const embed = new EmbedBuilder()
    .setColor(config.embedColor)
    .setTitle('🕵️ ' + question)
    .setDescription(options.map((o, i) => `${NUMBER_EMOJIS[i]} ${o} — **0 votes**`).join('\n'))
    .setFooter({ text: 'Poll anonim — siapa pilih apa tidak terlihat' })
    .setTimestamp();

  const anonCh = message.channel as TextChannel;
  const pollMsg = await anonCh.send({ embeds: [embed], components: rows });

  const db = getDB();
  db.anonPolls[pollMsg.id] = {
    messageId: pollMsg.id,
    channelId: message.channel.id,
    guildId: message.guild!.id,
    question,
    options,
    votes: {},
    ended: false,
  };
  saveDB(db);

  await message.delete().catch(() => null);
}

function buildAnonButtons(options: string[], ended: boolean): ActionRowBuilder<ButtonBuilder>[] {
  const rows: ActionRowBuilder<ButtonBuilder>[] = [];
  let row = new ActionRowBuilder<ButtonBuilder>();
  options.forEach((opt, i) => {
    if (i > 0 && i % 5 === 0) {
      rows.push(row);
      row = new ActionRowBuilder<ButtonBuilder>();
    }
    row.addComponents(
      new ButtonBuilder()
        .setCustomId(`anonpoll:vote:${i}`)
        .setLabel(`${NUMBER_EMOJIS[i]} ${opt.slice(0, 20)}`)
        .setStyle(ButtonStyle.Primary)
        .setDisabled(ended),
    );
  });
  rows.push(row);
  return rows;
}

// ── ?endpoll ──────────────────────────────────────────────────────────────────
export async function handleEndPoll(message: Message): Promise<void> {
  const db = getDB();
  const msgId = db.activePoll[message.channel.id];
  if (!msgId) { await message.reply('❌ Tidak ada poll aktif di channel ini.'); return; }

  // Check if it's an advpoll
  if (db.advPolls[msgId]) {
    await endAdvPoll(msgId, message.client);
    delete db.activePoll[message.channel.id];
    saveDB(db);
    await message.reply('✅ Poll dihentikan.');
    return;
  }

  // Basic poll — just announce
  try {
    const pollMsg = await message.channel.messages.fetch(msgId);
    const embed = EmbedBuilder.from(pollMsg.embeds[0]).setFooter({ text: 'Poll telah berakhir' });
    await pollMsg.edit({ embeds: [embed] });
    await pollMsg.reactions.removeAll();
  } catch {}

  delete db.activePoll[message.channel.id];
  saveDB(db);
  await message.reply('✅ Poll dihentikan.');
}

// ── Interaction handler ───────────────────────────────────────────────────────
export function registerPollInteractions(client: Client): void {
  // Reschedule advpolls on startup
  const db = getDB();
  for (const poll of Object.values(db.advPolls)) {
    if (!poll.ended && poll.endsAt > Date.now()) {
      setTimeout(() => endAdvPoll(poll.messageId, client), poll.endsAt - Date.now());
    }
  }

  client.on('interactionCreate', async (interaction) => {
    if (!interaction.isButton()) return;
    if (!(interaction as ButtonInteraction).customId.startsWith('anonpoll:vote:')) return;

    const idx = parseInt((interaction as ButtonInteraction).customId.split(':')[2], 10);
    const msgId = interaction.message.id;
    const db = getDB();
    const poll = db.anonPolls[msgId];
    if (!poll || poll.ended) {
      await interaction.reply({ content: '❌ Poll sudah berakhir.', ephemeral: true });
      return;
    }

    const previous = poll.votes[interaction.user.id];
    poll.votes[interaction.user.id] = idx;
    saveDB(db);

    const changed = previous !== undefined && previous !== idx;
    await interaction.reply({
      content: changed
        ? `✅ Pilihanmu diubah ke: **${poll.options[idx]}**`
        : `✅ Kamu memilih: **${poll.options[idx]}**`,
      ephemeral: true,
    });

    // Count and update embed
    const counts = poll.options.map((_, i) =>
      Object.values(poll.votes).filter(v => v === i).length,
    );
    const description = poll.options
      .map((o, i) => `${NUMBER_EMOJIS[i]} ${o} — **${counts[i]} votes**`)
      .join('\n');

    const embed = EmbedBuilder.from(interaction.message.embeds[0]).setDescription(description);
    await interaction.message.edit({ embeds: [embed] });
  });
}
