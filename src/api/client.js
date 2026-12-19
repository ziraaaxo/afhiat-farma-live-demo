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

export function setAuthToken(token) {
  authToken = token || null;
}

export function getAuthToken() {
  return authToken;
}

async function request(path, { method = 'GET', body, params } = {}) {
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

  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (authToken) headers.Authorization = `Bearer ${authToken}`;

  let res;
  try {
    res = await fetch(url.toString(), {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    throw new ApiError('Tidak dapat terhubung ke server aplikasi. Periksa koneksi Anda.', 0);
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

  return data;
}

export const api = {
  get: (path, params) => request(path, { params }),
  post: (path, body) => request(path, { method: 'POST', body }),
  put: (path, body) => request(path, { method: 'PUT', body }),
  del: (path) => request(path, { method: 'DELETE' }),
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