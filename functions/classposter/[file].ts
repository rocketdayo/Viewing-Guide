import { Env } from '../api/_shared';
import { base64ToBytes, ensureAssetsTable, readAsset, sanitizeAssetFile } from '../api/_assets';

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const { request, env, params, next } = context;
  if (!env.DB) return next();

  const rawFile = Array.isArray(params.file) ? params.file[0] : params.file;
  const file = sanitizeAssetFile(decodeURIComponent(String(rawFile || '')));
  if (!file) return next();

  try {
    await ensureAssetsTable(env.DB);
    const asset = await readAsset(env.DB, `classposter/${file}`);
    if (!asset) return next();
    const bytes = base64ToBytes(asset.body);
    const headers = new Headers();
    headers.set('content-type', asset.mime);
    headers.set('content-length', String(bytes.length));
    headers.set('cache-control', 'public, max-age=60, stale-while-revalidate=300');
    if (request.method === 'HEAD') {
      return new Response(null, { status: 200, headers });
    }
    return new Response(bytes, { status: 200, headers });
  } catch {
    return next();
  }
};
