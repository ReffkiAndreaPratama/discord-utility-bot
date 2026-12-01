import {
  Client,
  Message,
  TextChannel,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  ChannelType,
  PermissionsBitField,
  ButtonInteraction,
  ModalSubmitInteraction,
  StringSelectMenuInteraction,
  CategoryChannel,
  GuildMember,
  AttachmentBuilder,
} from 'discord.js';
import { config } from '../config.js';
import { readDB, writeDB } from '../utils/db.js';

interface TicketData {
  channelId: string;
  userId: string;
  guildId: string;
  reason: string;
  category: string;
  createdAt: number;
  closed: boolean;
}

interface TicketDB {
  panels: Record<string, string>;      // guildId → panelChannelId
  tickets: Record<string, TicketData>; // channelId → TicketData
  counter: Record<string, number>;     // guildId → ticket counter
}

const DB_FILE = 'tickets.json';

function getDB(): TicketDB {
  return readDB<TicketDB>(DB_FILE, { panels: {}, tickets: {}, counter: {} });
}
function saveDB(db: TicketDB): void {
  writeDB(DB_FILE, db);
}

const CATEGORIES_OPTIONS = [
  { label: 'General Support', value: 'general', emoji: '💬' },
  { label: 'Bug Report', value: 'bug', emoji: '🐛' },
  { label: 'Billing', value: 'billing', emoji: '💳' },
  { label: 'Partnership', value: 'partnership', emoji: '🤝' },
  { label: 'Other', value: 'other', emoji: '📋' },
];

export async function handleTicket(message: Message, args: string[]): Promise<void> {
  if (!message.guild || !message.member) return;

  const sub = args[0]?.toLowerCase();

  if (sub === 'setup') {
    if (!message.member.permissions.has('ManageChannels')) {
      await message.reply('❌ Kamu butuh izin **Manage Channels**.');
      return;
    }
    const channel = message.mentions.channels.first() as TextChannel | undefined;
    if (!channel) { await message.reply('❌ `?ticket setup #channel`'); return; }

    const embed = new EmbedBuilder()
      .setColor(config.embedColor)
      .setTitle('🎫 Ticket Support')
      .setDescription(
        'Butuh bantuan? Klik tombol di bawah untuk membuka tiket.\n\n' +
        '**Kategori tersedia:**\n' +
        CATEGORIES_OPTIONS.map(c => `${c.emoji} ${c.label}`).join('\n'),
      )
      .setFooter({ text: 'Pilih kategori setelah membuka tiket' });

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId('ticket:open')
        .setLabel('🎫 Buka Tiket')
        .setStyle(ButtonStyle.Primary),
    );

    await channel.send({ embeds: [embed], components: [row] });

    const db = getDB();
    db.panels[message.guild.id] = channel.id;
    saveDB(db);

    await message.reply(`✅ Panel tiket dikirim ke ${channel}`);

  } else if (sub === 'close') {
    const db = getDB();
    const ticket = db.tickets[message.channel.id];
    if (!ticket) { await message.reply('❌ Ini bukan channel tiket.'); return; }
    if (ticket.closed) { await message.reply('❌ Tiket sudah ditutup.'); return; }

    const embed = new EmbedBuilder()
      .setColor(0xed4245)
      .setDescription('⚠️ Apakah kamu yakin ingin menutup tiket ini?');

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId('ticket:confirm_close').setLabel('✅ Tutup').setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId('ticket:cancel_close').setLabel('❌ Batal').setStyle(ButtonStyle.Secondary),
    );
    await message.reply({ embeds: [embed], components: [row] });

  } else if (sub === 'add') {
    const db = getDB();
    const ticket = db.tickets[message.channel.id];
    if (!ticket) { await message.reply('❌ Ini bukan channel tiket.'); return; }
    const member = message.mentions.members?.first();
    if (!member) { await message.reply('❌ `?ticket add @user`'); return; }
    await (message.channel as TextChannel).permissionOverwrites.edit(member, {
      ViewChannel: true,
      SendMessages: true,
    });
    await message.reply(`✅ ${member} ditambahkan ke tiket.`);

  } else if (sub === 'remove') {
    const db = getDB();
    const ticket = db.tickets[message.channel.id];
    if (!ticket) { await message.reply('❌ Ini bukan channel tiket.'); return; }
    const member = message.mentions.members?.first();
    if (!member) { await message.reply('❌ `?ticket remove @user`'); return; }
    await (message.channel as TextChannel).permissionOverwrites.edit(member, {
      ViewChannel: false,
    });
    await message.reply(`✅ ${member} dihapus dari tiket.`);

  } else if (sub === 'transcript') {
    const db = getDB();
    const ticket = db.tickets[message.channel.id];
    if (!ticket) { await message.reply('❌ Ini bukan channel tiket.'); return; }
    await generateTranscript(message.channel as TextChannel, ticket);

  } else {
    await message.reply(
      '**Ticket Commands:**\n' +
      '`?ticket setup #channel` — buat panel\n' +
      '`?ticket close` — tutup tiket\n' +
      '`?ticket add @user` — tambah user\n' +
      '`?ticket remove @user` — hapus user\n' +
      '`?ticket transcript` — export transcript',
    );
  }
}

async function generateTranscript(channel: TextChannel, _ticket: TicketData): Promise<void> {
  const messages = await channel.messages.fetch({ limit: 100 });
  const lines = [...messages.values()]
    .reverse()
    .map(m => `[${new Date(m.createdTimestamp).toISOString()}] ${m.author.tag}: ${m.content}`)
    .join('\n');

  const attachment = new AttachmentBuilder(Buffer.from(lines, 'utf-8'), {
    name: `transcript-${channel.name}.txt`,
  });

  await channel.send({ content: '📄 **Transcript tiket ini:**', files: [attachment] });
}

export function registerTicketInteractions(client: Client): void {
  client.on('interactionCreate', async (interaction) => {
    // Button: open ticket
    if (interaction.isButton() && interaction.customId === 'ticket:open') {
      const modal = new ModalBuilder()
        .setCustomId('ticket:modal')
        .setTitle('Buka Tiket Baru');

      const reasonInput = new TextInputBuilder()
        .setCustomId('reason')
        .setLabel('Alasan / Deskripsi masalah')
        .setStyle(TextInputStyle.Paragraph)
        .setPlaceholder('Jelaskan masalahmu di sini...')
        .setRequired(true)
        .setMaxLength(500);

      modal.addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(reasonInput));
      await (interaction as ButtonInteraction).showModal(modal);
      return;
    }

    // Modal submit: create ticket channel
    if (interaction.isModalSubmit() && interaction.customId === 'ticket:modal') {
      await (interaction as ModalSubmitInteraction).deferReply({ ephemeral: true });
      const reason = (interaction as ModalSubmitInteraction).fields.getTextInputValue('reason');
      const guild = interaction.guild!;
      const member = interaction.member as GuildMember;

      // Send category dropdown
      const selectRow = new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId(`ticket:category:${member.id}:${encodeURIComponent(reason.slice(0, 100))}`)
          .setPlaceholder('Pilih kategori...')
          .addOptions(
            CATEGORIES_OPTIONS.map(c =>
              new StringSelectMenuOptionBuilder()
                .setLabel(c.label)
                .setValue(c.value)
                .setEmoji(c.emoji),
            ),
          ),
      );

      await (interaction as ModalSubmitInteraction).editReply({
        content: '✅ Alasan diterima. Pilih kategori tiket:',
        components: [selectRow],
      });
      return;
    }

    // Select menu: choose category and create channel
    if (interaction.isStringSelectMenu() && interaction.customId.startsWith('ticket:category:')) {
      const parts = interaction.customId.split(':');
      const userId = parts[2];
      const reason = decodeURIComponent(parts.slice(3).join(':'));
      const category = (interaction as StringSelectMenuInteraction).values[0];

      if (interaction.user.id !== userId) {
        await interaction.reply({ content: '❌ Ini bukan untukmu.', ephemeral: true });
        return;
      }

      await (interaction as StringSelectMenuInteraction).deferUpdate();

      const guild = interaction.guild!;
      const member = interaction.member as GuildMember;
      const db = getDB();

      // Find or create Tickets category
      let ticketCategory = guild.channels.cache.find(
        c => c.type === ChannelType.GuildCategory && c.name === 'Tickets',
      ) as CategoryChannel | undefined;

      if (!ticketCategory) {
        ticketCategory = await guild.channels.create({
          name: 'Tickets',
          type: ChannelType.GuildCategory,
        }) as CategoryChannel;
      }

      db.counter[guild.id] = (db.counter[guild.id] ?? 0) + 1;
      const ticketNum = db.counter[guild.id];

      const channelName = `ticket-${member.user.username.toLowerCase().replace(/[^a-z0-9]/g, '')}-${ticketNum}`;

      const ticketChannel = await guild.channels.create({
        name: channelName,
        type: ChannelType.GuildText,
        parent: ticketCategory.id,
        permissionOverwrites: [
          {
            id: guild.id,
            deny: [PermissionsBitField.Flags.ViewChannel],
          },
          {
            id: member.id,
            allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages],
          },
        ],
      }) as TextChannel;

      const catLabel = CATEGORIES_OPTIONS.find(c => c.value === category)?.label ?? category;

      const embed = new EmbedBuilder()
        .setColor(config.embedColor)
        .setTitle(`🎫 Tiket #${ticketNum}`)
        .addFields(
          { name: '👤 User', value: `<@${member.id}>`, inline: true },
          { name: '📂 Kategori', value: catLabel, inline: true },
          { name: '📝 Alasan', value: reason },
        )
        .setTimestamp();

      const closeRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId('ticket:confirm_close')
          .setLabel('🔒 Tutup Tiket')
          .setStyle(ButtonStyle.Danger),
      );

      await ticketChannel.send({ content: `<@${member.id}>`, embeds: [embed], components: [closeRow] });

      db.tickets[ticketChannel.id] = {
        channelId: ticketChannel.id,
        userId: member.id,
        guildId: guild.id,
        reason,
        category,
        createdAt: Date.now(),
        closed: false,
      };
      saveDB(db);

      await (interaction as StringSelectMenuInteraction).editReply({
        content: `✅ Tiketmu dibuat: ${ticketChannel}`,
        components: [],
      });
      return;
    }

    // Button: confirm close
    if (interaction.isButton() && interaction.customId === 'ticket:confirm_close') {
      const db = getDB();
      const ticket = db.tickets[interaction.channel!.id];
      if (!ticket) {
        await interaction.reply({ content: '❌ Ini bukan channel tiket.', ephemeral: true });
        return;
      }

      await interaction.reply({ content: '🔒 Tiket ditutup. Channel akan dihapus dalam 5 detik...' });

      ticket.closed = true;
      saveDB(db);

      await generateTranscript(interaction.channel as TextChannel, ticket);

      setTimeout(async () => {
        try {
          await (interaction.channel as TextChannel).delete('Ticket closed');
        } catch {}
      }, 5000);
      return;
    }

    // Button: cancel close
    if (interaction.isButton() && interaction.customId === 'ticket:cancel_close') {
      await interaction.reply({ content: '✅ Penutupan dibatalkan.', ephemeral: true });
      return;
    }
  });
}
