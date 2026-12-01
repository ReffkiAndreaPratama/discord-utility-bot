# ⚙️ Utility Bot — Cara Pakai

**Prefix: `?`**

## 👋 Welcome System
| Command | Contoh | Fungsi |
|---------|--------|--------|
| `?welcome set #channel` | `?welcome set #sambutan` | Set channel welcome |
| `?welcome message [teks]` | `?welcome message Halo {user}!` | Custom pesan (support {user} {server} {count}) |
| `?welcome embed on/off` | `?welcome embed on` | Toggle mode embed |
| `?welcome test` | `?welcome test` | Preview welcome message |
| `?goodbye set #channel [pesan]` | `?goodbye set #log Selamat tinggal {user}` | Goodbye message |
| `?joinrole @role` | `?joinrole @Member` | Auto-role saat join |

## 🎫 Ticket System
| Command | Fungsi |
|---------|--------|
| `?ticket setup #channel` | Buat panel ticket dengan tombol |
| `?ticket close` | Tutup tiket saat ini |
| `?ticket add @user` | Tambah user ke tiket |
| `?ticket remove @user` | Hapus user dari tiket |
| `?ticket transcript` | Export isi tiket ke file .txt |

## 📊 Poll
| Command | Contoh | Fungsi |
|---------|--------|--------|
| `?poll [pertanyaan] \| [opsi1] \| [opsi2]` | `?poll Makan apa? \| Nasi \| Mie` | Poll biasa |
| `?advpoll [pertanyaan] \| [opsi...] \| [durasi]` | `?advpoll ... \| 10m` | Poll dengan timer |
| `?anonpoll [pertanyaan] \| [opsi...]` | — | Poll anonim |
| `?endpoll` | — | Akhiri poll di channel ini |

## ⏰ Reminder
| Command | Contoh | Fungsi |
|---------|--------|--------|
| `?remind [durasi] [pesan]` | `?remind 30m minum obat` | Reminder via DM |
| `?remind channel [durasi] [pesan]` | `?remind channel 1h rapat` | Reminder ke channel |
| `?reminders` | — | Lihat semua reminder aktif |
| `?cancelremind [id]` | `?cancelremind 3` | Batalkan reminder |

## 📈 Server Stats
| Command | Fungsi |
|---------|--------|
| `?stats setup` | Buat VC channels yang tampilkan statistik server |
| `?stats remove` | Hapus stats channels |

## 🛠 Utility
| Command | Contoh | Fungsi |
|---------|--------|--------|
| `?translate [lang] [teks]` | `?translate en halo` | Terjemahkan teks |
| `?weather [kota]` | `?weather Jakarta` | Info cuaca |
| `?calc [ekspresi]` | `?calc 2^10 + 5` | Kalkulator |
| `?qr [teks]` | `?qr https://google.com` | Generate QR code |
| `?shorturl [url]` | `?shorturl https://...` | Persingkat URL |
| `?color [hex]` | `?color ff5733` | Info warna |
| `?timestamp [tanggal]` | `?timestamp 2026-12-31 23:59` | Discord timestamp |
| `?snowflake [id]` | `?snowflake 929300913137549363` | Decode Discord ID |
| `?permissions [@user]` | `?permissions @admin` | Lihat permissions |
| `?embed [judul] \| [deskripsi] \| [warna]` | `?embed Halo \| Selamat datang \| 5865f2` | Custom embed |

Ketik `?help` untuk melihat semua command.
