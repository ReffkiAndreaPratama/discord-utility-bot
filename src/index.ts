import 'dotenv/config';
import {
  Client,
  GatewayIntentBits,
  Partials,
  Message,
  ActivityType,
} from 'discord.js';

import { config } from './config.js';

import { handleWelcome, handleGoodbye, handleJoinRole, registerWelcomeEvents } from './commands/welcome.js';
import { handleTicket, registerTicketInteractions } from './commands/ticket.js';
import { handlePoll, handleAdvPoll, handleAnonPoll, handleEndPoll, registerPollInteractions } from './commands/poll.js';
import { handleRemind, handleReminders, handleCancelRemind, rescheduleReminders } from './commands/reminder.js';
import { handleStats, rescheduleStats } from './commands/stats.js';
import {
  handleTranslate,
  handleWeather,
  handleCalc,
  handleQR,
  handleShortURL,
  handleColor,
  handleTimestamp,
  handleSnowflake,
  handlePermissions,
  handleEmbed,
} from './commands/misc.js';

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildMessageReactions,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildPresences,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.DirectMessages,
  ],
  partials: [
    Partials.Channel,
    Partials.Message,
    Partials.GuildMember,
    Partials.Reaction,
  ],
});

// ── Register event listeners ──────────────────────────────────────────────────
registerWelcomeEvents(client);
registerTicketInteractions(client);
registerPollInteractions(client);

// ── Ready ─────────────────────────────────────────────────────────────────────
client.once('ready', (c) => {
  console.log(`✅  Logged in as ${c.user.tag}`);
  c.user.setActivity(`${config.prefix}help | Utility Bot`, { type: ActivityType.Watching });

  rescheduleReminders(client);
  rescheduleStats(client);
});

// ── Message command router ────────────────────────────────────────────────────
client.on('messageCreate', async (message: Message) => {
  if (message.author.bot) return;
  if (!message.content.startsWith(config.prefix)) return;

  const args = message.content.slice(config.prefix.length).trim().split(/\s+/);
  const command = args.shift()?.toLowerCase();

  if (!command) return;

  try {
    switch (command) {
      // ── Welcome ────────────────────────────────────────────────────────────
      case 'welcome':
        await handleWelcome(message, args);
        break;
      case 'goodbye':
        await handleGoodbye(message, args);
        break;
      case 'joinrole':
        await handleJoinRole(message, args);
        break;

      // ── Ticket ─────────────────────────────────────────────────────────────
      case 'ticket':
        await handleTicket(message, args);
        break;

      // ── Poll ───────────────────────────────────────────────────────────────
      case 'poll':
        await handlePoll(message, args);
        break;
      case 'advpoll':
        await handleAdvPoll(message, args);
        break;
      case 'anonpoll':
        await handleAnonPoll(message, args);
        break;
      case 'endpoll':
        await handleEndPoll(message);
        break;

      // ── Reminder ───────────────────────────────────────────────────────────
      case 'remind':
        await handleRemind(message, args);
        break;
      case 'reminders':
        await handleReminders(message);
        break;
      case 'cancelremind':
        await handleCancelRemind(message, args);
        break;

      // ── Stats ──────────────────────────────────────────────────────────────
      case 'stats':
        await handleStats(message, args);
        break;

      // ── Misc ───────────────────────────────────────────────────────────────
      case 'translate':
        await handleTranslate(message, args);
        break;
      case 'weather':
        await handleWeather(message, args);
        break;
      case 'calc':
        await handleCalc(message, args);
        break;
      case 'qr':
        await handleQR(message, args);
        break;
      case 'shorturl':
        await handleShortURL(message, args);
        break;
      case 'color':
        await handleColor(message, args);
        break;
      case 'timestamp':
        await handleTimestamp(message, args);
        break;
      case 'snowflake':
        await handleSnowflake(message, args);
        break;
      case 'permissions':
        await handlePermissions(message, args);
        break;
      case 'embed':
        await handleEmbed(message, args);
        break;

      // ── Help ───────────────────────────────────────────────────────────────
      case 'help':
        await sendHelp(message);
        break;

      default:
        // Unknown command — ignore silently
        break;
    }
  } catch (err) {
    console.error(`Command error (${command}):`, err);
    try {
      await message.reply('❌ Terjadi error saat menjalankan command. Lihat log untuk detail.');
    } catch {}
  }
});

async function sendHelp(message: Message): Promise<void> {
  const { EmbedBuilder } = await import('discord.js');
  const p = config.prefix;
  const embed = new EmbedBuilder()
    .setColor(config.embedColor)
    .setTitle('📖 Utility Bot — Daftar Command')
    .addFields(
      {
        name: '👋 Welcome',
        value: [
          `\`${p}welcome set #ch\` — set channel`,
          `\`${p}welcome message [teks]\` — custom message`,
          `\`${p}welcome embed on/off\` — toggle embed`,
          `\`${p}welcome test\` — preview`,
          `\`${p}goodbye set #ch [msg]\` — goodbye`,
          `\`${p}joinrole @role\` — auto role`,
        ].join('\n'),
      },
      {
        name: '🎫 Ticket',
        value: [
          `\`${p}ticket setup #ch\` — panel`,
          `\`${p}ticket close\` — tutup`,
          `\`${p}ticket add/remove @user\``,
          `\`${p}ticket transcript\``,
        ].join('\n'),
      },
      {
        name: '📊 Poll',
        value: [
          `\`${p}poll [q] | [o1] | [o2]\``,
          `\`${p}advpoll [q] | [o1] | [o2] | [dur]\``,
          `\`${p}anonpoll [q] | [o1] | [o2]\``,
          `\`${p}endpoll\``,
        ].join('\n'),
      },
      {
        name: '⏰ Reminder',
        value: [
          `\`${p}remind [dur] [pesan]\` — DM`,
          `\`${p}remind channel [dur] [pesan]\``,
          `\`${p}reminders\` — lihat aktif`,
          `\`${p}cancelremind [id]\``,
        ].join('\n'),
      },
      {
        name: '📈 Stats',
        value: [
          `\`${p}stats setup\` — buat VC stats`,
          `\`${p}stats remove\``,
        ].join('\n'),
      },
      {
        name: '🔧 Misc',
        value: [
          `\`${p}translate [lang] [teks]\``,
          `\`${p}weather [kota]\``,
          `\`${p}calc [ekspresi]\``,
          `\`${p}qr [teks]\``,
          `\`${p}shorturl [url]\``,
          `\`${p}color [hex]\``,
          `\`${p}timestamp [YYYY-MM-DD HH:mm]\``,
          `\`${p}snowflake [id]\``,
          `\`${p}permissions [@user]\``,
          `\`${p}embed [judul] | [desc] | [hex]\``,
        ].join('\n'),
      },
    )
    .setFooter({ text: `Prefix: ${p}` });

  await message.reply({ embeds: [embed] });
}

// ── Login ─────────────────────────────────────────────────────────────────────
client.login(config.token);
