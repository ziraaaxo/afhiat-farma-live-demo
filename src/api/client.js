/**
 * Klien API terpusat untuk frontend React.
 * Menyisipkan token sesi otomatis dan menormalkan pesan galat dari backend.
 */

// Alamat backend. Kosong = pakai path relatif '/api' (proxy Vite saat dev).
// Produksi: set VITE_API_URL=https://be-apotek-express.vercel.app (tanpa '/' di akhir).
const API_ORIGIN = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const BASE = `${API_ORIGIN}/api`;

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

let authToken = null;
const getCache = new Map();
const inFlightGet = new Map();

const STALE_TTL_MS = 5 * 60_000;

function getCacheTtl(path) {
  if (path.startsWith('/auth')) return 0;
  if (path.startsWith('/products') || path.startsWith('/suppliers')) return 60_000;
  return 20_000;
}

export function clearApiCache(prefix = '') {
  if (!prefix) {
    getCache.clear();
    return;
  }
  for (const key of getCache.keys()) {
    if (key.includes(prefix)) {
      getCache.delete(key);
    }
  }
}

function invalidateForMutation(path) {
  if (path.startsWith('/stock/scan-nota') || path.startsWith('/chatbot')) return;
  if (path.startsWith('/stock')) {
    ['/stock', '/products', '/dashboard', '/history', '/procurement'].forEach(clearApiCache);
    return;
  }
  if (path.startsWith('/products')) {
    ['/products', '/dashboard', '/procurement'].forEach(clearApiCache);
    return;
  }
  if (path.startsWith('/suppliers')) {
    ['/suppliers', '/dashboard', '/procurement'].forEach(clearApiCache);
    return;
  }
  if (path.startsWith('/procurement')) {
    ['/procurement', '/dashboard'].forEach(clearApiCache);
    return;
  }
  clearApiCache();
}

export function setAuthToken(token) {
  const next = token || null;
  if (authToken !== next) {
    clearApiCache();
    inFlightGet.clear();
  }
  authToken = next;
}

export function getAuthToken() {
  return authToken;
}

async function request(path, { method = 'GET', body, params, timeoutMs } = {}) {
  if (import.meta.env.VITE_STATIC_DEMO === 'true') {
    const { handleStaticRequest } = await import('./staticDemo.js');
    return handleStaticRequest(path, { method, body, params, token: authToken });
  }

  const url = new URL(`${BASE}${path}`, window.location.origin);
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, value);
      }
    });
  }

  const urlString = url.toString();
  const ttl = method === 'GET' ? getCacheTtl(path) : 0;

  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (authToken) headers.Authorization = `Bearer ${authToken}`;

  const execFetch = async () => {
    const controller = timeoutMs ? new AbortController() : null;
    const timer = timeoutMs ? window.setTimeout(() => controller.abort(), timeoutMs) : null;

    let res;
    try {
      res = await fetch(urlString, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
        signal: controller?.signal,
      });
    } catch (err) {
      if (err?.name === 'AbortError') {
        throw new ApiError('Waktu tunggu server habis. Silakan coba lagi.', 408);
      }
      throw new ApiError('Tidak dapat terhubung ke server aplikasi. Periksa koneksi Anda.', 0);
    } finally {
      if (timer !== null) window.clearTimeout(timer);
    }

    const text = await res.text();
    let data = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch (err) {
        data = null;
      }
    }

    if (!res.ok) {
      const message = (data && (data.message || data.error)) || 'Permintaan gagal diproses.';
      throw new ApiError(message, res.status);
    }

    if (method === 'GET' && ttl > 0) {
      const now = Date.now();
      getCache.set(urlString, {
        data,
        freshAt: now + ttl,
        staleAt: now + Math.max(ttl, STALE_TTL_MS),
      });
    } else if (method !== 'GET') {
      invalidateForMutation(path);
    }

    return data;
  };

  const runDedupedGet = () => {
    if (inFlightGet.has(urlString)) {
      return inFlightGet.get(urlString);
    }
    const promise = execFetch().finally(() => {
      inFlightGet.delete(urlString);
    });
    inFlightGet.set(urlString, promise);
    return promise;
  };

  if (method === 'GET' && ttl > 0) {
    const cached = getCache.get(urlString);
    const now = Date.now();
    if (cached && cached.freshAt > now) {
      return cached.data;
    }
    if (cached && cached.staleAt > now) {
      runDedupedGet().catch(() => {});
      return cached.data;
    }
    return runDedupedGet();
  }

  return execFetch();
}

export function prefetchAppData() {
  if (!authToken) return;
  const targets = [
    ['/products', { limit: 1000 }],
    ['/suppliers'],
    ['/products', { page: 1, limit: 10 }],
    ['/stock/masuk', { limit: 200 }],
    ['/stock/keluar', { limit: 200 }],
    ['/history', { page: 1, limit: 20 }],
    ['/procurement'],
    ['/procurement/status'],
  ];
  Promise.allSettled(targets.map(([p, params]) => request(p, { params })));
}

export const api = {
  get: (path, params, opts) => request(path, { ...opts, params }),
  post: (path, body, opts) => request(path, { ...opts, method: 'POST', body }),
  put: (path, body, opts) => request(path, { ...opts, method: 'PUT', body }),
  del: (path, opts) => request(path, { ...opts, method: 'DELETE' }),
  downloadHistoryCsv: async () => {
    if (import.meta.env.VITE_STATIC_DEMO === 'true') {
      const { exportStaticCsv } = await import('./staticDemo.js');
      return new Blob([exportStaticCsv()], { type: 'text/csv;charset=utf-8' });
    }
    const res = await fetch(`${BASE}/history/export.csv`, {
      headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined,
    });
    if (!res.ok) throw new ApiError('Gagal mengunduh log.', res.status);
    return res.blob();
  },
};