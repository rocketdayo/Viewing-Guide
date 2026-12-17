import { AppDataState } from '../types';
import type { GasParsedItem } from './congestionSync';
import { sanitizeAppData } from './storage';

const TOKEN_KEY = 'sgfes_cloud_admin_token';
const SHARED_CONTENT_BASE = 'https://viewing-guide-new-version.pages.dev';

export interface CloudResult {
  success: boolean;
  error?: string;
  updatedAt?: string | null;
}

let cloudAvailable = true;
let sharedContentBase: string | null = null;

export function isCloudAvailable(): boolean {
  return cloudAvailable;
}

export function getAdminToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAdminToken(token: string | null): void {
  try {
    if (token) {
      sessionStorage.setItem(TOKEN_KEY, token);
    } else {
      sessionStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    return;
  }
}

function isJsonResponse(response: Response): boolean {
  return (response.headers.get('content-type') || '').includes('application/json');
}

export async function fetchCloudContent(): Promise<AppDataState | null> {
  if (!cloudAvailable && !sharedContentBase) return null;

  const primary = await requestContent(sharedContentBase ? SHARED_CONTENT_BASE : '');
  if (primary) return primary;
  if (sharedContentBase) return null;

  const shared = await requestContent(SHARED_CONTENT_BASE);
  if (shared) {
    sharedContentBase = SHARED_CONTENT_BASE;
    cloudAvailable = true;
    return shared;
  }

  cloudAvailable = false;
  return null;
}

async function requestContent(base: string): Promise<AppDataState | null> {
  try {
    const response = await fetch(`${base}/api/content`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });

    if (response.status === 404) {
      return null;
    }

    if (!response.ok || !isJsonResponse(response)) {
      return null;
    }

    const json = await response.json();
    if (json && json.success && json.data) {
      baselineUpdatedAt = typeof json.updatedAt === 'string' ? json.updatedAt : null;
      return sanitizeAppData(json.data);
    }

    return null;
  } catch {
    return null;
  }
}

let baselineUpdatedAt: string | null = null;

export function getCloudUpdatedAt(): string | null {
  return baselineUpdatedAt;
}

export async function fetchCloudCongestion(): Promise<Record<string, GasParsedItem> | null> {
  if (!cloudAvailable) return null;

  try {
    const response = await fetch('/api/congestion', {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });

    if (response.status === 404) {
      return {};
    }

    if (!response.ok || !isJsonResponse(response)) {
      return null;
    }

    const json = await response.json();
    if (json && json.success && json.data && typeof json.data === 'object') {
      return json.data as Record<string, GasParsedItem>;
    }

    return null;
  } catch {
    return null;
  }
}

export async function loginAdmin(password: string): Promise<{ success: boolean; token?: string; error?: string }> {
  try {
    const response = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ password }),
    });

    if (!isJsonResponse(response)) {
      return { success: false, error: 'Admin API is not available on this host' };
    }

    const json = await response.json();
    if (json && json.success && typeof json.token === 'string') {
      setAdminToken(json.token);
      return { success: true, token: json.token };
    }

    return { success: false, error: json?.error || 'Invalid credentials' };
  } catch {
    return { success: false, error: 'Admin API is not available on this host' };
  }
}

export async function saveCloudContent(data: Partial<AppDataState>, token: string): Promise<CloudResult> {
  try {
    const response = await fetch('/api/content', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ data }),
    });

    if (!isJsonResponse(response)) {
      return { success: false, error: 'Cloud storage API is not available on this host' };
    }

    const json = await response.json();
    if (json && json.success) {
      baselineUpdatedAt = typeof json.updatedAt === 'string' ? json.updatedAt : null;
      cloudAvailable = true;
      return { success: true, updatedAt: baselineUpdatedAt };
    }

    return { success: false, error: json?.error || 'Failed to save content' };
  } catch {
    return { success: false, error: 'Network error while saving content' };
  }
}

export async function saveCloudCongestion(
  data: Record<string, GasParsedItem>,
  token: string
): Promise<CloudResult> {
  try {
    const response = await fetch('/api/congestion', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ data }),
    });

    if (!isJsonResponse(response)) {
      return { success: false, error: 'Cloud storage API is not available on this host' };
    }

    const json = await response.json();
    return json && json.success
      ? { success: true, updatedAt: json.updatedAt }
      : { success: false, error: json?.error || 'Failed to save congestion' };
  } catch {
    return { success: false, error: 'Network error while saving congestion' };
  }
}
