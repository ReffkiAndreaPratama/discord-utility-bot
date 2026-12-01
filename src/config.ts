import 'dotenv/config';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const config = {
  token: process.env.DISCORD_TOKEN ?? '',
  ownerId: process.env.OWNER_ID ?? '929300913137549363',
  prefix: process.env.PREFIX ?? '?',
  embedColor: 0x5865f2 as const,
  dataDir: process.env.DATA_DIR ?? path.join(__dirname, '..', '..', 'data'),
};

if (!config.token) {
  console.error('❌  DISCORD_TOKEN is not set in .env');
  process.exit(1);
}
