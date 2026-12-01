import fs from 'fs';
import path from 'path';
import { config } from '../config.js';

function ensureDir(dir: string): void {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

export function readDB<T>(filename: string, defaultValue: T): T {
  ensureDir(config.dataDir);
  const file = path.join(config.dataDir, filename);
  if (!fs.existsSync(file)) return defaultValue;
  try {
    return JSON.parse(fs.readFileSync(file, 'utf-8')) as T;
  } catch {
    return defaultValue;
  }
}

export function writeDB<T>(filename: string, data: T): void {
  ensureDir(config.dataDir);
  const file = path.join(config.dataDir, filename);
  fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf-8');
}
