import { Env } from './_shared';

const MIME_BY_EXT: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  pdf: 'application/pdf',
};

export function sanitizeAssetFile(file: string): string | null {
  const clean = String(file || '').trim();
  if (!/^[A-Za-z0-9._-]+$/.test(clean)) return null;
  const ext = clean.split('.').pop()?.toLowerCase() || '';
  if (!MIME_BY_EXT[ext]) return null;
  return clean;
}

export function mimeFromFile(file: string): string {
  const ext = file.split('.').pop()?.toLowerCase() || '';
  return MIME_BY_EXT[ext] || 'application/octet-stream';
}

let tableReady = false;

export async function ensureAssetsTable(db: D1Database): Promise<void> {
  if (tableReady) return;
  await db
    .prepare(
      'CREATE TABLE IF NOT EXISTS assets (name TEXT PRIMARY KEY, mime TEXT NOT NULL, size INTEGER NOT NULL, body TEXT NOT NULL, updated_at TEXT NOT NULL)'
    )
    .run();
  tableReady = true;
}

export async function readAsset(
  db: D1Database,
  name: string
): Promise<{ mime: string; body: string; updatedAt: string } | null> {
  const row = await db
    .prepare('SELECT mime, body, updated_at FROM assets WHERE name = ?')
    .bind(name)
    .first<{ mime: string; body: string; updated_at: string }>();
  if (!row) return null;
  return { mime: row.mime, body: row.body, updatedAt: row.updated_at };
}

export async function writeAsset(
  db: D1Database,
  name: string,
  mime: string,
  size: number,
  body: string
): Promise<string> {
  const now = new Date().toISOString();
  await db
    .prepare(
      'INSERT INTO assets (name, mime, size, body, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(name) DO UPDATE SET mime = excluded.mime, size = excluded.size, body = excluded.body, updated_at = excluded.updated_at'
    )
    .bind(name, mime, size, body, now)
    .run();
  return now;
}

export function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export type AssetEnv = Env;
