# 🤖 Utility Bot

Discord Utility Bot lengkap dengan TypeScript + discord.js v14.

## Fitur

| Kategori | Commands |
|---|---|
| **👋 Welcome** | `?welcome`, `?goodbye`, `?joinrole` |
| **🎫 Ticket** | `?ticket setup/close/add/remove/transcript` |
| **📊 Poll** | `?poll`, `?advpoll`, `?anonpoll`, `?endpoll` |
| **⏰ Reminder** | `?remind`, `?reminders`, `?cancelremind` |
| **📈 Server Stats** | `?stats setup/remove` |
| **🔧 Misc** | `?translate`, `?weather`, `?calc`, `?qr`, `?shorturl`, `?color`, `?timestamp`, `?snowflake`, `?permissions`, `?embed` |

## Setup

1. **Clone/download** bot ini ke foldermu.

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Buat file `.env`** dari `.env.example`:
   ```bash
   cp .env.example .env
   ```

4. **Isi `.env`:**
   ```env
   DISCORD_TOKEN=your_bot_token_here
   OWNER_ID=your_discord_id
   PREFIX=?
   ```

5. **Jalankan bot:**
   ```bash
   # Development (hot reload)
   npm run dev

   # Production
   npm run build
   npm start
   ```

## Bot Permissions yang Dibutuhkan

- `Administrator` (atau minimal):
- `Manage Channels` — untuk ticket & stats VC
- `Manage Roles` — untuk joinrole
- `Manage Messages` — untuk hapus pesan poll
- `Send Messages`, `Embed Links`, `Attach Files`
- `Add Reactions` — untuk poll reaction
- `Read Message History`

## Privileged Intents (Discord Developer Portal)

Aktifkan di [Discord Developer Portal](https://discord.com/developers/applications):
- **Server Members Intent** — untuk welcome/goodbye/joinrole
- **Message Content Intent** — untuk prefix commands
- **Presence Intent** — untuk online count di stats

## Struktur Data

Data disimpan di folder `data/`:
- `welcome.json` — konfigurasi welcome per server
- `tickets.json` — data tiket aktif
- `polls.json` — data poll aktif
- `reminders.json` — reminder aktif
- `stats.json` — konfigurasi stats channels

## Command Reference

### Welcome
```
?welcome set #channel         → set channel welcome
?welcome message Halo {user}! → custom message
?welcome embed on/off         → toggle embed
?welcome test                 → preview welcome
?goodbye set #channel [pesan] → set goodbye
?joinrole @role               → auto role saat join
```

Variabel tersedia: `{user}`, `{server}`, `{count}`

### Ticket
```
?ticket setup #channel   → kirim panel "Buka Tiket"
?ticket close            → tutup tiket (dengan konfirmasi)
?ticket add @user        → tambah user ke tiket
?ticket remove @user     → hapus user dari tiket
?ticket transcript       → export ke .txt
```

### Poll
```
?poll Mau makan apa? | Nasi | Mie | Roti
?advpoll Voting? | Ya | Tidak | 30m
?anonpoll Siapa favorit? | A | B | C
?endpoll
```

Format durasi: `30s`, `10m`, `2h`, `1d`, `1w`

### Reminder
```
?remind 30m Minum air
?remind channel 2h Rapat dimulai!
?reminders
?cancelremind ABC123
```

### Stats
```
?stats setup   → buat 4 VC channels (update tiap 10 menit)
?stats remove  → hapus stats channels
```

### Misc
```
?translate en Halo dunia
?weather Jakarta
?calc 2 + 2 * 10
?qr https://example.com
?shorturl https://very-long-url.com/path
?color #5865F2
?timestamp 2024-12-25 00:00
?snowflake 1234567890123456789
?permissions @user
?embed Judul | Deskripsi | #FF0000
```

## Teknologi

- **discord.js** v14
- **TypeScript** 5
- **dotenv** — environment variables
- **tsx** — development hot reload
- Storage: JSON files (tidak perlu database)
