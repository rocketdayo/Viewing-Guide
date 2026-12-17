import { Env, jsonResponse, requireAdmin, readJsonBody } from '../../_shared';
import { ensureAssetsTable, sanitizeAssetFile, mimeFromFile, writeAsset } from '../../_assets';

const MAX_DECODED_BYTES = 1400000;

export const onRequestPut: PagesFunction<Env> = async ({ request, env, params }) => {
  if (!env.DB) {
    return jsonResponse({ success: false, error: 'DB binding is not configured' }, 503);
  }

  const unauthorized = await requireAdmin(request, env);
  if (unauthorized) return unauthorized;

  const rawFile = Array.isArray(params.file) ? params.file[0] : params.file;
  const file = sanitizeAssetFile(decodeURIComponent(String(rawFile || '')));
  if (!file) {
    return jsonResponse({ success: false, error: 'invalid file name' }, 400);
  }

  try {
    const payload = await readJsonBody(request, 4 * 1024 * 1024);
    const data = (payload as { data?: unknown }).data;
    const mimeRaw = (payload as { mime?: unknown }).mime;
    if (typeof data !== 'string' || !data) {
      return jsonResponse({ success: false, error: 'data must be a base64 string' }, 400);
    }
    const cleanBase64 = data.replace(/^data:[^;]+;base64,/, '').replace(/\s+/g, '');
    if (!/^[A-Za-z0-9+/=]+$/.test(cleanBase64)) {
      return jsonResponse({ success: false, error: 'data must be base64' }, 400);
    }
    const decodedBytes = Math.floor((cleanBase64.length * 3) / 4);
    if (decodedBytes > MAX_DECODED_BYTES) {
      return jsonResponse({ success: false, error: 'file is too large (max 1.4MB)' }, 413);
    }
    const mime = typeof mimeRaw === 'string' && mimeRaw ? mimeRaw.split(';')[0] : mimeFromFile(file);

    await ensureAssetsTable(env.DB);
    const updatedAt = await writeAsset(env.DB, `classposter/${file}`, mime, decodedBytes, cleanBase64);

    return jsonResponse({ success: true, name: file, size: decodedBytes, updatedAt }, 200, {
      'cache-control': 'no-store',
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'PAYLOAD_TOO_LARGE') {
      return jsonResponse({ success: false, error: 'payload too large' }, 413);
    }
    return jsonResponse({ success: false, error: 'Failed to save asset' }, 400);
  }
};

export const onRequestDelete: PagesFunction<Env> = async ({ request, env, params }) => {
  if (!env.DB) {
    return jsonResponse({ success: false, error: 'DB binding is not configured' }, 503);
  }
  const unauthorized = await requireAdmin(request, env);
  if (unauthorized) return unauthorized;
  const rawFile = Array.isArray(params.file) ? params.file[0] : params.file;
  const file = sanitizeAssetFile(decodeURIComponent(String(rawFile || '')));
  if (!file) {
    return jsonResponse({ success: false, error: 'invalid file name' }, 400);
  }
  try {
    await ensureAssetsTable(env.DB);
    await env.DB.prepare('DELETE FROM assets WHERE name = ?').bind(`classposter/${file}`).run();
    return jsonResponse({ success: true }, 200, { 'cache-control': 'no-store' });
  } catch {
    return jsonResponse({ success: false, error: 'Failed to delete asset' }, 500);
  }
};
