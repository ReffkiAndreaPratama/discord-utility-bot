import {
  Message,
  EmbedBuilder,
  AttachmentBuilder,
  TextChannel,
} from 'discord.js';
import { config } from '../config.js';
import { truncate } from '../utils/format.js';

// ── Helpers ───────────────────────────────────────────────────────────────────

async function fetchJSON<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json() as Promise<T>;
}

async function fetchText(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

// ── ?translate [lang] [teks] ─────────────────────────────────────────────────
export async function handleTranslate(message: Message, args: string[]): Promise<void> {
  const lang = args[0];
  const text = args.slice(1).join(' ');
  if (!lang || !text) {
    await message.reply('❌ Format: `?translate [lang] [teks]`\nContoh: `?translate en Halo dunia`');
    return;
  }

  const loading = await message.reply('⏳ Menerjemahkan...');
  try {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=auto|${encodeURIComponent(lang)}`;
    const data = await fetchJSON<{ responseData: { translatedText: string }; responseStatus: number }>(url);

    if (data.responseStatus !== 200) throw new Error('Translation failed');

    const embed = new EmbedBuilder()
      .setColor(config.embedColor)
      .setTitle('🌐 Terjemahan')
      .addFields(
        { name: 'Asli', value: truncate(text), inline: false },
        { name: `Terjemahan (→ ${lang})`, value: truncate(data.responseData.translatedText), inline: false },
      );

    await loading.edit({ content: '', embeds: [embed] });
  } catch {
    await loading.edit('❌ Gagal menerjemahkan. Periksa kode bahasa (contoh: `en`, `id`, `ja`).');
  }
}

// ── ?weather [kota] ──────────────────────────────────────────────────────────
export async function handleWeather(message: Message, args: string[]): Promise<void> {
  const city = args.join(' ');
  if (!city) { await message.reply('❌ Format: `?weather [kota]`'); return; }

  const loading = await message.reply('⏳ Mengambil data cuaca...');
  try {
    const url = `https://wttr.in/${encodeURIComponent(city)}?format=j1`;
    const data = await fetchJSON<{
      current_condition: Array<{
        temp_C: string;
        humidity: string;
        windspeedKmph: string;
        weatherDesc: Array<{ value: string }>;
        FeelsLikeC: string;
      }>;
      nearest_area: Array<{
        areaName: Array<{ value: string }>;
        country: Array<{ value: string }>;
      }>;
    }>(url);

    const cc = data.current_condition[0];
    const area = data.nearest_area[0];
    const location = `${area.areaName[0].value}, ${area.country[0].value}`;

    const embed = new EmbedBuilder()
      .setColor(config.embedColor)
      .setTitle(`🌤️ Cuaca di ${location}`)
      .addFields(
        { name: '🌡️ Suhu', value: `${cc.temp_C}°C (Terasa ${cc.FeelsLikeC}°C)`, inline: true },
        { name: '💧 Kelembaban', value: `${cc.humidity}%`, inline: true },
        { name: '💨 Angin', value: `${cc.windspeedKmph} km/h`, inline: true },
        { name: '📋 Kondisi', value: cc.weatherDesc[0].value, inline: false },
      )
      .setFooter({ text: 'Data: wttr.in' })
      .setTimestamp();

    await loading.edit({ content: '', embeds: [embed] });
  } catch {
    await loading.edit('❌ Kota tidak ditemukan atau gagal mengambil data cuaca.');
  }
}

// ── ?calc [ekspresi] ─────────────────────────────────────────────────────────
export async function handleCalc(message: Message, args: string[]): Promise<void> {
  const expr = args.join(' ').trim();
  if (!expr) { await message.reply('❌ Format: `?calc [ekspresi]`\nContoh: `?calc 2 + 2 * 10`'); return; }

  // Safe evaluator — only allow numbers, operators, parentheses, spaces, dots
  if (!/^[\d\s\+\-\*\/\%\^\(\)\.]+$/.test(expr)) {
    await message.reply('❌ Ekspresi tidak valid. Hanya angka dan operator `+ - * / % ( )` yang diizinkan.');
    return;
  }

  try {
    const result = safeEval(expr);
    if (!isFinite(result)) { await message.reply('❌ Hasil tidak valid (pembagian dengan 0?).'); return; }

    const embed = new EmbedBuilder()
      .setColor(config.embedColor)
      .setTitle('🧮 Kalkulator')
      .addFields(
        { name: 'Ekspresi', value: `\`${expr}\``, inline: false },
        { name: 'Hasil', value: `\`${result}\``, inline: false },
      );

    await message.reply({ embeds: [embed] });
  } catch {
    await message.reply('❌ Ekspresi tidak valid.');
  }
}

/** Safe math evaluator using recursive descent parser */
function safeEval(expr: string): number {
  const tokens = expr.replace(/\s/g, '').split('');
  let pos = 0;

  function peek(): string { return tokens[pos] ?? ''; }
  function consume(): string { return tokens[pos++] ?? ''; }

  function parseNumber(): number {
    let numStr = '';
    if (peek() === '-') { numStr += consume(); }
    while (/[\d.]/.test(peek())) numStr += consume();
    if (numStr === '' || numStr === '-') throw new Error('Expected number');
    return parseFloat(numStr);
  }

  function parseFactor(): number {
    if (peek() === '(') {
      consume(); // '('
      const val = parseExpr();
      if (peek() !== ')') throw new Error("Expected ')'");
      consume(); // ')'
      return val;
    }
    return parseNumber();
  }

  function parseTerm(): number {
    let left = parseFactor();
    while (['*', '/', '%'].includes(peek())) {
      const op = consume();
      const right = parseFactor();
      if (op === '*') left *= right;
      else if (op === '/') left /= right;
      else left %= right;
    }
    return left;
  }

  function parseExpr(): number {
    let left = parseTerm();
    while (['+', '-'].includes(peek())) {
      const op = consume();
      const right = parseTerm();
      if (op === '+') left += right;
      else left -= right;
    }
    return left;
  }

  const result = parseExpr();
  if (pos < tokens.length) throw new Error('Unexpected token');
  return result;
}

// ── ?qr [teks] ───────────────────────────────────────────────────────────────
export async function handleQR(message: Message, args: string[]): Promise<void> {
  const text = args.join(' ');
  if (!text) { await message.reply('❌ Format: `?qr [teks/url]`'); return; }

  const url = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(text)}`;
  const embed = new EmbedBuilder()
    .setColor(config.embedColor)
    .setTitle('📱 QR Code')
    .setDescription(`\`${truncate(text, 100)}\``)
    .setImage(url);

  await message.reply({ embeds: [embed] });
}

// ── ?shorturl [url] ──────────────────────────────────────────────────────────
export async function handleShortURL(message: Message, args: string[]): Promise<void> {
  const url = args[0];
  if (!url) { await message.reply('❌ Format: `?shorturl [url]`'); return; }

  const loading = await message.reply('⏳ Memperpendek URL...');
  try {
    const apiUrl = `https://tinyurl.com/api-create.php?url=${encodeURIComponent(url)}`;
    const short = await fetchText(apiUrl);

    if (!short.startsWith('https://tinyurl.com')) throw new Error('Invalid response');

    const embed = new EmbedBuilder()
      .setColor(config.embedColor)
      .setTitle('🔗 URL Diperpendek')
      .addFields(
        { name: 'Asli', value: truncate(url, 500), inline: false },
        { name: 'Pendek', value: short, inline: false },
      );

    await loading.edit({ content: '', embeds: [embed] });
  } catch {
    await loading.edit('❌ Gagal memperpendek URL.');
  }
}

// ── ?color [hex] ─────────────────────────────────────────────────────────────
export async function handleColor(message: Message, args: string[]): Promise<void> {
  let hex = args[0]?.replace(/^#/, '').toLowerCase();
  if (!hex || !/^[0-9a-f]{3,8}$/.test(hex)) {
    await message.reply('❌ Format: `?color [hex]`\nContoh: `?color #5865F2` atau `?color FF0000`');
    return;
  }
  // Expand 3-digit hex
  if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
  if (hex.length === 6) {
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    const decimal = parseInt(hex, 16);

    const embed = new EmbedBuilder()
      .setColor(decimal)
      .setTitle(`🎨 Warna #${hex.toUpperCase()}`)
      .setThumbnail(`https://singlecolorimage.com/get/${hex}/100x100`)
      .addFields(
        { name: 'HEX', value: `#${hex.toUpperCase()}`, inline: true },
        { name: 'RGB', value: `rgb(${r}, ${g}, ${b})`, inline: true },
        { name: 'Decimal', value: String(decimal), inline: true },
      );

    await message.reply({ embeds: [embed] });
  } else {
    await message.reply('❌ Gunakan format HEX 3 atau 6 karakter.');
  }
}

// ── ?timestamp [YYYY-MM-DD HH:mm] ────────────────────────────────────────────
export async function handleTimestamp(message: Message, args: string[]): Promise<void> {
  const dateStr = args.join(' ');
  if (!dateStr) {
    await message.reply('❌ Format: `?timestamp [YYYY-MM-DD HH:mm]`\nContoh: `?timestamp 2024-12-25 00:00`');
    return;
  }

  const date = new Date(dateStr);
  if (isNaN(date.getTime())) {
    await message.reply('❌ Format tanggal tidak valid. Gunakan: `YYYY-MM-DD HH:mm`');
    return;
  }

  const unix = Math.floor(date.getTime() / 1000);
  const styles: Array<[string, string]> = [
    ['t', 'Waktu Singkat'],
    ['T', 'Waktu Panjang'],
    ['d', 'Tanggal Singkat'],
    ['D', 'Tanggal Panjang'],
    ['f', 'Tanggal & Waktu'],
    ['F', 'Tanggal & Waktu Panjang'],
    ['R', 'Relatif'],
  ];

  const embed = new EmbedBuilder()
    .setColor(config.embedColor)
    .setTitle('🕐 Discord Timestamp')
    .setDescription(
      styles.map(([s, label]) => `**${label}:** \`<t:${unix}:${s}>\` → <t:${unix}:${s}>`).join('\n'),
    )
    .addFields({ name: 'Unix Timestamp', value: String(unix) });

  await message.reply({ embeds: [embed] });
}

// ── ?snowflake [id] ──────────────────────────────────────────────────────────
export async function handleSnowflake(message: Message, args: string[]): Promise<void> {
  const id = args[0];
  if (!id || !/^\d{17,20}$/.test(id)) {
    await message.reply('❌ Format: `?snowflake [discord_id]`');
    return;
  }

  // Discord epoch: January 1, 2015
  const DISCORD_EPOCH = 1420070400000n;
  const snowflake = BigInt(id);
  const timestamp = Number((snowflake >> 22n) + DISCORD_EPOCH);
  const workerId = Number((snowflake & 0x3E0000n) >> 17n);
  const processId = Number((snowflake & 0x1F000n) >> 12n);
  const increment = Number(snowflake & 0xFFFn);

  const date = new Date(timestamp);

  const embed = new EmbedBuilder()
    .setColor(config.embedColor)
    .setTitle('❄️ Snowflake Decoder')
    .addFields(
      { name: 'ID', value: id, inline: false },
      { name: '📅 Dibuat', value: `<t:${Math.floor(timestamp / 1000)}:F> (<t:${Math.floor(timestamp / 1000)}:R>)`, inline: false },
      { name: '🕐 Timestamp', value: String(timestamp), inline: true },
      { name: '⚙️ Worker ID', value: String(workerId), inline: true },
      { name: '🔄 Process ID', value: String(processId), inline: true },
      { name: '🔢 Increment', value: String(increment), inline: true },
    );

  await message.reply({ embeds: [embed] });
}

// ── ?permissions [@user] ─────────────────────────────────────────────────────
export async function handlePermissions(message: Message, args: string[]): Promise<void> {
  if (!message.guild) return;

  const member = message.mentions.members?.first() ?? message.member;
  if (!member) { await message.reply('❌ Tidak dapat menemukan member.'); return; }

  const perms = member.permissions;
  const ALL_PERMS: Array<[string, bigint]> = [
    ['Administrator', 8n],
    ['Manage Guild', 32n],
    ['Manage Roles', 268435456n],
    ['Manage Channels', 16n],
    ['Manage Messages', 8192n],
    ['Manage Webhooks', 536870912n],
    ['Manage Nicknames', 134217728n],
    ['Manage Emojis', 1073741824n],
    ['Kick Members', 2n],
    ['Ban Members', 4n],
    ['Create Invite', 64n],
    ['Change Nickname', 67108864n],
    ['View Channels', 1024n],
    ['Send Messages', 2048n],
    ['Send TTS', 4096n],
    ['Embed Links', 16384n],
    ['Attach Files', 32768n],
    ['Read History', 65536n],
    ['Mention Everyone', 131072n],
    ['Add Reactions', 64n],
    ['Use External Emojis', 262144n],
    ['View Audit Log', 128n],
    ['Voice Connect', 1048576n],
    ['Voice Speak', 2097152n],
    ['Voice Mute', 4194304n],
    ['Voice Deafen', 8388608n],
    ['Voice Move', 16777216n],
    ['Use VAD', 33554432n],
    ['Priority Speaker', 256n],
    ['Stream', 512n],
  ];

  const granted = ALL_PERMS.filter(([, bit]) => perms.has(bit));
  const denied  = ALL_PERMS.filter(([, bit]) => !perms.has(bit));

  const embed = new EmbedBuilder()
    .setColor(config.embedColor)
    .setTitle(`🔑 Permissions: ${member.user.tag}`)
    .addFields(
      {
        name: '✅ Diberikan',
        value: granted.length ? granted.map(([n]) => `\`${n}\``).join(', ') : 'Tidak ada',
        inline: false,
      },
      {
        name: '❌ Tidak Diberikan',
        value: denied.length ? denied.map(([n]) => `\`${n}\``).join(', ') : 'Tidak ada',
        inline: false,
      },
    )
    .setThumbnail(member.user.displayAvatarURL());

  await message.reply({ embeds: [embed] });
}

// ── ?embed [judul] | [deskripsi] | [hex_color] ───────────────────────────────
export async function handleEmbed(message: Message, args: string[]): Promise<void> {
  const raw = args.join(' ');
  const parts = raw.split('|').map(s => s.trim());
  if (parts.length < 2) {
    await message.reply('❌ Format: `?embed [judul] | [deskripsi] | [hex_color (opsional)]`');
    return;
  }

  const [title, description, colorStr] = parts;

  let color: number = config.embedColor;
  if (colorStr) {
    const hex = colorStr.replace(/^#/, '');
    if (/^[0-9a-fA-F]{6}$/.test(hex)) {
      color = parseInt(hex, 16);
    }
  }

  const embed = new EmbedBuilder()
    .setColor(color)
    .setTitle(title.slice(0, 256))
    .setDescription(description.slice(0, 4096))
    .setTimestamp()
    .setFooter({ text: `Dibuat oleh ${message.author.tag}` });

  await (message.channel as TextChannel).send({ embeds: [embed] });
  await message.delete().catch(() => null);
}
