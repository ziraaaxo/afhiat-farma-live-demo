/**
 * Riwayat Stok & Penjualan: log gabungan + filter jenis + unduh CSV.
 * Sesuai design/spec/riwayat.md.
 */

import { useCallback, useEffect, useState } from 'react';
import { ChevronDown, Download, Search } from 'lucide-react';
import { api } from '../api/client.js';
import PageLayout from '../components/PageLayout.jsx';
import StatusDot from '../components/StatusDot.jsx';
import { EmptyState, Pagination, Toast } from '../components/ui.jsx';

const JENIS_LABEL = {
  penjualan: 'Penjualan',
  stok_masuk: 'Stok Masuk',
  stok_keluar: 'Stok Keluar',
};

export default function StockHistoryView() {
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, total_pages: 1, limit: 20 });
  const [rekap, setRekap] = useState([]);
  const [jenis, setJenis] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [toast, setToast] = useState(null);
  const [loading, setLoading] = useState(true);

  const muat = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/history', { jenis, q, page, limit: 20 });
      setRows(res.data);
      setMeta(res.meta);
      setRekap(res.rekap);
    } catch (err) {
      setToast({ tone: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }, [jenis, q, page]);

  useEffect(() => {
    muat();
  }, [muat]);

  const hitungJenis = (nama) => {
    if (nama === 'penjualan') return rekap.find((r) => r.jenis === 'penjualan')?.n ?? 0;
    if (nama === 'stok_masuk') return rekap.find((r) => r.jenis === 'stok_masuk')?.n ?? 0;
    if (nama === 'stok_keluar') return rekap.find((r) => r.jenis === 'stok_keluar')?.n ?? 0;
    return rekap.reduce((a, r) => a + r.n, 0);
  };

  const opsi = [
    { value: '', label: `Semua Aktivitas (${hitungJenis('semua')})` },
    { value: 'penjualan', label: `Penjualan TRX (${hitungJenis('penjualan')})` },
    { value: 'stok_masuk', label: `Stok Masuk (${hitungJenis('stok_masuk')})` },
    { value: 'stok_keluar', label: `Stok Keluar (${hitungJenis('stok_keluar')})` },
  ];

  const unduhCsv = async () => {
    try {
      const blob = await api.downloadHistoryCsv();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'riwayat-stok-penjualan.csv';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      setToast({ tone: 'error', message: err.message });
    }
  };

  return (
    <PageLayout
      title="Riwayat Stok & Penjualan"
      subtitle="Log gabungan transaksi penjualan, stok masuk, dan stok keluar"
      actions={
        <button type="button" onClick={unduhCsv} className="btn-secondary">
          <Download size={16} strokeWidth={1.5} />
          Unduh Log CSV
        </button>
      }
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:flex-1">
          <Search
            size={16}
            strokeWidth={1.5}
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted"
          />
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="Cari kode TRX atau nama obat…"
            aria-label="Cari riwayat"
            className="form-input h-11 pl-9"
          />
        </div>
        <div className="relative w-full sm:w-[240px] sm:shrink-0">
          <select
            value={jenis}
            onChange={(e) => {
              setJenis(e.target.value);
              setPage(1);
            }}
            aria-label="Filter jenis riwayat"
            className="form-select h-11 appearance-none pr-9 font-medium"
          >
            {opsi.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <ChevronDown
            size={16}
            strokeWidth={1.5}
            aria-hidden="true"
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted"
          />
        </div>
      </div>

      <div className="mt-4 md:mt-5 md:app-card md:overflow-hidden" data-guide-target="riwayat-tabel">
        {/* Daftar kartu vertikal khusus mobile (< 768px) */}
        <div className="space-y-2.5 md:hidden">
          {loading ? (
            <p className="py-6 text-center text-body text-ink-muted">Memuat riwayat…</p>
          ) : rows.length === 0 ? (
            <EmptyState
              title="Riwayat tidak ditemukan"
              description="Ubah filter jenis atau kata kunci pencarian."
            />
          ) : (
            rows.map((row) => (
              <article
                key={`${row.jenis}-${row.referensi}-${row.created_at}`}
                className="app-card px-3.5 py-3"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <p className="min-w-0 truncate text-body font-semibold text-ink-main">
                    {row.referensi} • {row.nama_produk}
                  </p>
                  <p
                    className={`shrink-0 whitespace-nowrap text-right text-[13px] font-bold ${
                      row.jenis === 'stok_masuk'
                        ? 'text-emerald-400'
                        : row.jenis === 'stok_keluar'
                          ? 'text-rose-400'
                          : 'text-ink-main'
                    }`}
                  >
                    {row.perubahan_stok >= 0 ? '+' : ''}
                    {row.perubahan_stok} {row.satuan}
                  </p>
                </div>
                <p className="mt-1 truncate text-caption text-ink-muted">
                  {row.tanggal} • {JENIS_LABEL[row.jenis] || row.jenis} • {row.keterangan}
                </p>
              </article>
            ))
          )}
        </div>

        {/* Tabel desktop (>= 768px) */}
        <div className="hidden md:block">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-white/[0.08] bg-transparent">
                <th className="table-head py-2.5 pl-4 pr-2.5">Tanggal</th>
                <th className="table-head px-2.5 py-2.5">Jenis</th>
                <th className="table-head px-2.5 py-2.5">Referensi</th>
                <th className="table-head px-2.5 py-2.5">Produk</th>
                <th className="table-head px-2.5 py-2.5">Perubahan Stok</th>
                <th className="table-head py-2.5 pl-2.5 pr-4">Keterangan</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-body text-ink-muted">
                    Memuat riwayat…
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <EmptyState
                      title="Riwayat tidak ditemukan"
                      description="Ubah filter jenis atau kata kunci pencarian."
                    />
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={`${row.jenis}-${row.referensi}-${row.created_at}`} className="border-t border-white/[0.06]">
                    <td className="table-cell px-4">{row.tanggal}</td>
                    <td className="table-cell px-4">
                      <StatusDot
                        tone={
                          row.jenis === 'penjualan'
                            ? 'brand'
                            : row.jenis === 'stok_masuk'
                              ? 'safe'
                              : 'attention'
                        }
                        label={JENIS_LABEL[row.jenis] || row.jenis}
                      />
                    </td>
                    <td className="table-cell px-4 text-ink-muted">{row.referensi}</td>
                    <td className="table-cell px-4 font-semibold text-ink-main">{row.nama_produk}</td>
                    <td
                      className={`table-cell px-4 font-semibold ${
                        row.perubahan_stok >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {row.perubahan_stok >= 0 ? '+' : ''}
                      {row.perubahan_stok} {row.satuan}
                    </td>
                    <td className="table-cell px-4">{row.keterangan}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="border-t border-white/[0.08]">
          <Pagination
            page={meta.page}
            totalPages={meta.total_pages}
            onChange={setPage}
            info={`Menampilkan ${rows.length ? (meta.page - 1) * meta.limit + 1 : 0}–${
              (meta.page - 1) * meta.limit + rows.length
            } dari ${meta.total} aktivitas`}
          />
        </div>
      </div>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </PageLayout>
  );
}
