/**
 * Data Master Produk Obat - CRUD, pencarian, filter kategori, SatuanBeli & IsiPerKemasan.
 * Sesuai design/spec/produk.md & dataset asli UMKM (PRD001-PRD658).
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Plus, Search } from 'lucide-react';
import { api } from '../api/client.js';
import PageLayout from '../components/PageLayout.jsx';
import StatusDot from '../components/StatusDot.jsx';
import {
  EmptyState,
  Field,
  InfiniteScrollSentinel,
  Modal,
  QuickSearchDock,
  SearchableSelect,
  TableActionButtons,
  Toast,
} from '../components/ui.jsx';

const FORM_KOSONG = {
  id_produk: '',
  nama_produk: '',
  kategori: '',
  satuan: '',
  satuan_beli: 'Box',
  isi_per_kemasan: '1',
  harga_jual: '',
  stok_saat_ini: '',
  stok_minimum: '',
};

const SATUAN_BELI_OPSI = ['Box', 'Botol', 'Pcs', 'Tube', 'Renteng', 'Roll', 'Kali', 'Strip', 'Sachet'];

function rupiah(nilai) {
  return `Rp ${Number(nilai || 0).toLocaleString('id-ID')}`;
}

export default function ProductsView() {
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, total_pages: 1, limit: 30 });
  const [kategoriList, setKategoriList] = useState([]);
  const [q, setQ] = useState('');
  const [kategori, setKategori] = useState('');
  const [modal, setModal] = useState(null); // 'tambah' | 'edit' | 'hapus'
  const [form, setForm] = useState(FORM_KOSONG);
  const [formError, setFormError] = useState('');
  const [toast, setToast] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [dockOpen, setDockOpen] = useState(false);
  const loadingMoreRef = useRef(false);
  const topFilterRef = useRef(null);
  const BATCH_SIZE = 30;

  const muat = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/products', { q, kategori, page: 1, limit: BATCH_SIZE });
      setRows(res.data);
      setMeta(res.meta);
      setKategoriList(res.kategori);
    } catch (err) {
      setToast({ tone: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }, [q, kategori]);

  const muatLebihBanyak = useCallback(async () => {
    if (loadingMoreRef.current || loading || meta.page >= meta.total_pages) return;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    try {
      const res = await api.get('/products', { q, kategori, page: meta.page + 1, limit: BATCH_SIZE });
      setRows((prev) => [...prev, ...res.data]);
      setMeta(res.meta);
    } catch (err) {
      setToast({ tone: 'error', message: err.message });
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [q, kategori, loading, meta.page, meta.total_pages]);

  useEffect(() => {
    muat();
  }, [muat]);

  const opsiKategori = useMemo(() => {
    const total = kategoriList.reduce((a, k) => a + k.n, 0);
    return [
      { value: '', label: `Semua Kategori (${total})` },
      ...kategoriList.map((k) => ({
        value: k.kategori,
        label: `${k.kategori} (${k.n})`,
      })),
    ];
  }, [kategoriList]);

  const bukaTambah = () => {
    setForm(FORM_KOSONG);
    setFormError('');
    setModal('tambah');
  };

  const bukaEdit = (row) => {
    setForm({
      id_produk: row.id_produk,
      nama_produk: row.nama_produk,
      kategori: row.kategori,
      satuan: row.satuan,
      satuan_beli: row.satuan_beli || 'Box',
      isi_per_kemasan: String(row.isi_per_kemasan || 1),
      harga_jual: String(row.harga_jual),
      stok_saat_ini: String(row.stok_saat_ini),
      stok_minimum: String(row.stok_minimum),
    });
    setFormError('');
    setModal('edit');
  };

  const simpan = async (event) => {
    event.preventDefault();
    setFormError('');
    if (
      !form.id_produk.trim() ||
      !form.nama_produk.trim() ||
      !form.kategori.trim() ||
      !form.satuan.trim() ||
      !form.satuan_beli.trim()
    ) {
      setFormError('ID produk, nama produk, kategori, satuan, dan satuan beli wajib diisi.');
      return;
    }
    if (String(form.isi_per_kemasan).trim() === '' || Number(form.isi_per_kemasan) <= 0) {
      setFormError('Isi per kemasan harus bilangan bulat lebih dari 0.');
      return;
    }
    if (String(form.harga_jual).trim() === '') {
      setFormError('Harga jual wajib diisi.');
      return;
    }
    if (String(form.stok_minimum).trim() === '') {
      setFormError('Stok minimum wajib diisi.');
      return;
    }
    const payload = {
      id_produk: form.id_produk.trim().toUpperCase(),
      nama_produk: form.nama_produk.trim(),
      kategori: form.kategori.trim(),
      satuan: form.satuan.trim(),
      satuan_beli: form.satuan_beli.trim(),
      isi_per_kemasan: Number(form.isi_per_kemasan),
      harga_jual: Number(form.harga_jual),
      stok_minimum: Number(form.stok_minimum),
    };
    if (modal === 'tambah') {
      payload.stok_saat_ini = String(form.stok_saat_ini).trim() === '' ? 0 : Number(form.stok_saat_ini);
    }

    try {
      if (modal === 'tambah') {
        await api.post('/products', payload);
        setToast({ tone: 'success', message: 'Produk berhasil ditambahkan.' });
      } else {
        await api.put(`/products/${encodeURIComponent(form.id_produk)}`, payload);
        setToast({ tone: 'success', message: 'Produk berhasil diperbarui.' });
      }
      setModal(null);
      muat();
    } catch (err) {
      setFormError(err.message);
    }
  };

  const hapus = async () => {
    try {
      await api.del(`/products/${encodeURIComponent(form.id_produk)}`);
      setToast({ tone: 'success', message: 'Produk berhasil dihapus.' });
      setModal(null);
      muat();
    } catch (err) {
      setToast({ tone: 'error', message: err.message });
    }
  };

  const namaKategoriValid = kategoriList.length > 0;
  const pilihanKategori = Array.from(
    new Set([...kategoriList.map((k) => k.kategori), form.kategori].filter(Boolean))
  );
  const pilihanSatuanBeli = Array.from(new Set([...SATUAN_BELI_OPSI, form.satuan_beli].filter(Boolean)));
  const totalSkuAktif = kategoriList.reduce((a, k) => a + k.n, 0) || meta.total || 658;

  return (
    <PageLayout
      title="Data Master Produk Obat"
      subtitle={`Katalog lengkap Apotek Afhiat Farma (PRD001–PRD${String(totalSkuAktif).padStart(3, '0')}) • ${totalSkuAktif} SKU aktif`}
      hideMobileBackToTop
      actions={
        <button type="button" onClick={bukaTambah} className="btn-primary" data-guide-target="produk-tambah">
          <Plus size={16} strokeWidth={1.5} />
          Tambah Produk
        </button>
      }
    >
      <div
        ref={topFilterRef}
        className={`rounded-2xl border border-white/[0.11] bg-[#0F172A] p-2.5 shadow-card sm:sticky sm:top-2 sm:z-20 ${
          dockOpen ? 'hidden sm:block' : ''
        }`}
      >
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:flex-1">
            <Search
              size={16}
              strokeWidth={1.5}
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted"
            />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari ID atau nama obat…"
              aria-label="Cari produk"
              className="form-input h-11 pl-9"
              data-guide-target="produk-cari"
            />
          </div>
          <div className="relative w-full sm:w-[240px] sm:shrink-0">
            <select
              value={kategori}
              onChange={(e) => setKategori(e.target.value)}
              aria-label="Filter kategori produk"
              className="form-select h-11 appearance-none pr-9 font-medium"
            >
              {opsiKategori.map((opt) => (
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
      </div>
      {!loading && meta.total > 0 ? (
        <p className="mt-2.5 px-1 text-caption text-ink-muted tabular-nums">
          Menampilkan <strong className="font-semibold text-ink-secondary">{rows.length}</strong> dari{' '}
          <strong className="font-semibold text-ink-secondary">{meta.total}</strong> produk
        </p>
      ) : null}

      <QuickSearchDock
        anchorRef={topFilterRef}
        open={dockOpen}
        onOpenChange={setDockOpen}
        query={q}
        onQueryChange={setQ}
        placeholder="Cari ID atau nama obat…"
        filterValue={kategori}
        onFilterChange={setKategori}
        filterOptions={opsiKategori}
        filterLabel="Filter kategori produk"
        buttonLabel="Cari Produk"
      />

      <div className="mt-4 md:mt-5 md:app-card md:overflow-hidden">
        {/* Daftar kartu vertikal khusus mobile (< 768px) agar bebas geser samping */}
        <div className="space-y-2.5 md:hidden">
          {loading ? (
            <p className="py-6 text-center text-body text-ink-muted">Memuat data produk…</p>
          ) : rows.length === 0 ? (
            <EmptyState
              title="Produk tidak ditemukan"
              description="Ubah kata kunci pencarian atau tambah produk baru."
            />
          ) : (
            rows.map((row) => {
              const menipis = row.stok_saat_ini < row.stok_minimum;
              const kritis =
                menipis && row.stok_saat_ini <= Math.max(1, Math.floor(row.stok_minimum * 0.25));
              return (
                <article
                  key={row.id_produk}
                  style={{ contentVisibility: 'auto', containIntrinsicSize: '76px' }}
                  className={`app-card px-3.5 py-3 ${
                    kritis
                      ? 'border-l-4 border-l-status-return'
                      : menipis
                        ? 'border-l-4 border-l-status-attention'
                        : ''
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="min-w-0 truncate text-body font-semibold text-ink-main">
                      {row.id_produk} • {row.nama_produk}
                    </p>
                    <p
                      className={`shrink-0 whitespace-nowrap text-right text-[13px] font-bold ${
                        kritis
                          ? 'text-rose-400'
                          : menipis
                            ? 'text-amber-400'
                            : 'text-ink-main'
                      }`}
                    >
                      {menipis
                        ? `Stok: ${row.stok_saat_ini} / Min ${row.stok_minimum}`
                        : `${rupiah(row.harga_jual)} / ${row.satuan}`}
                    </p>
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <p className="min-w-0 truncate text-caption text-ink-muted">
                      {row.kategori} • Beli: {row.satuan_beli || 'Box'} ({row.isi_per_kemasan || 1} {row.satuan})
                    </p>
                    <div className="shrink-0">
                      <TableActionButtons
                        editLabel={`Edit ${row.nama_produk}`}
                        deleteLabel={`Hapus ${row.nama_produk}`}
                        onEdit={() => bukaEdit(row)}
                        onDelete={() => {
                          setForm({ ...row });
                          setModal('hapus');
                        }}
                      />
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>

        {/* Tabel desktop (>= 768px) — header bersih tanpa kotak keliling, pas di 1280px tanpa scrollbar */}
        <div className="hidden md:block">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-white/[0.08] bg-transparent">
                <th className="table-head whitespace-nowrap py-3 pl-3.5 pr-1.5">IDProduk</th>
                <th className="table-head whitespace-nowrap px-1.5 py-3">NamaProduk</th>
                <th className="table-head whitespace-nowrap px-1.5 py-3">Kategori</th>
                <th className="table-head whitespace-nowrap px-1.5 py-3">SatuanBeli</th>
                <th className="table-head whitespace-nowrap px-1.5 py-3">Isi/Kemasan</th>
                <th className="table-head whitespace-nowrap px-1.5 py-3">Satuan</th>
                <th className="table-head whitespace-nowrap px-1.5 py-3">HargaJual</th>
                <th className="table-head whitespace-nowrap px-1.5 py-3">Stok / Min</th>
                <th className="table-head whitespace-nowrap px-1.5 py-3">Status</th>
                <th className="table-head whitespace-nowrap py-3 pl-1.5 pr-3.5">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={10} className="px-4 py-8 text-center text-body text-ink-muted">
                    Memuat data produk…
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={10}>
                    <EmptyState
                      title="Produk tidak ditemukan"
                      description="Ubah kata kunci pencarian atau filter kategori."
                    />
                  </td>
                </tr>
              ) : (
                rows.map((row) => {
                  const menipis = row.stok_saat_ini < row.stok_minimum;
                  const kritis =
                    menipis && row.stok_saat_ini <= Math.max(1, Math.floor(row.stok_minimum * 0.25));
                  return (
                    <tr
                      key={row.id_produk}
                      style={{ contentVisibility: 'auto', containIntrinsicSize: '48px' }}
                      className={`border-t border-white/[0.06] ${
                        kritis
                          ? 'border-l-4 border-l-status-return'
                          : menipis
                            ? 'border-l-4 border-l-status-attention'
                            : ''
                      }`}
                    >
                      <td className="table-cell whitespace-nowrap py-3 pl-3.5 pr-1.5 text-[12.5px] text-ink-muted">
                        {row.id_produk}
                      </td>
                      <td className="table-cell px-1.5 py-3 text-[12.5px] font-semibold text-ink-main">
                        {row.nama_produk}
                      </td>
                      <td className="table-cell px-1.5 py-3 text-[12.5px]">{row.kategori}</td>
                      <td className="table-cell whitespace-nowrap px-1.5 py-3 text-[12.5px]">
                        {row.satuan_beli || 'Box'}
                      </td>
                      <td className="table-cell whitespace-nowrap px-1.5 py-3 text-[12.5px]">
                        {row.isi_per_kemasan || 1} {row.satuan}
                      </td>
                      <td className="table-cell whitespace-nowrap px-1.5 py-3 text-[12.5px]">{row.satuan}</td>
                      <td className="table-cell whitespace-nowrap px-1.5 py-3 text-[12.5px]">
                        {rupiah(row.harga_jual)}
                      </td>
                      <td
                        className={`table-cell whitespace-nowrap px-1.5 py-3 text-[12.5px] font-semibold ${
                          kritis
                            ? 'text-rose-400'
                            : menipis
                              ? 'text-amber-400'
                              : 'text-ink-main'
                        }`}
                      >
                        {row.stok_saat_ini} / {row.stok_minimum}
                      </td>
                      <td className="table-cell whitespace-nowrap px-1.5 py-3 text-[12.5px]">
                        <StatusDot
                          tone={kritis ? 'return' : menipis ? 'attention' : 'safe'}
                          label={kritis ? 'Kritis' : menipis ? 'Menipis' : 'Aman'}
                          colored={menipis}
                        />
                      </td>
                      <td className="table-cell whitespace-nowrap py-2.5 pl-1.5 pr-3.5">
                        <TableActionButtons
                          editLabel={`Edit ${row.nama_produk}`}
                          deleteLabel={`Hapus ${row.nama_produk}`}
                          onEdit={() => bukaEdit(row)}
                          onDelete={() => {
                            setForm({ ...row });
                            setModal('hapus');
                          }}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <InfiniteScrollSentinel
          hasMore={meta.page < meta.total_pages}
          loadingMore={loadingMore}
          onLoadMore={muatLebihBanyak}
          total={meta.total}
          shownCount={rows.length}
          itemLabel="produk"
        />
      </div>

      <Modal
        open={modal === 'tambah' || modal === 'edit'}
        title={modal === 'tambah' ? 'Tambah Produk Obat' : `Edit Produk ${form.id_produk}`}
        subtitle="Kolom sesuai dataset UMKM (Satuan Jual, Satuan Beli, dan Isi per Kemasan)."
        onClose={() => setModal(null)}
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" className="btn-secondary" onClick={() => setModal(null)}>
              Batal
            </button>
            <button type="submit" form="form-produk" className="btn-primary">
              Simpan Produk
            </button>
          </div>
        }
      >
        <form id="form-produk" onSubmit={simpan} className="space-y-4" noValidate>
          {modal === 'tambah' ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="ID Produk" required hint="Contoh: PRD659">
                <input
                  value={form.id_produk}
                  onChange={(e) => setForm({ ...form, id_produk: e.target.value })}
                  className="form-input"
                  placeholder="PRD659"
                  required
                />
              </Field>
              <Field label="Kategori" required>
                {namaKategoriValid ? (
                  <SearchableSelect
                    value={form.kategori}
                    onChange={(val) => setForm({ ...form, kategori: val })}
                    options={pilihanKategori.map((item) => ({ value: item, label: item }))}
                    placeholder="Pilih kategori"
                    searchPlaceholder="Cari kategori…"
                  />
                ) : (
                  <input
                    value={form.kategori}
                    onChange={(e) => setForm({ ...form, kategori: e.target.value })}
                    className="form-input"
                    required
                  />
                )}
              </Field>
            </div>
          ) : null}

          <Field label="Nama Produk" required>
            <input
              value={form.nama_produk}
              onChange={(e) => setForm({ ...form, nama_produk: e.target.value })}
              className="form-input"
              placeholder="Contoh: Paracetamol 500 mg Tablet"
              required
            />
          </Field>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {modal !== 'tambah' ? (
              <Field label="Kategori" required>
                {namaKategoriValid ? (
                  <SearchableSelect
                    value={form.kategori}
                    onChange={(val) => setForm({ ...form, kategori: val })}
                    options={pilihanKategori.map((item) => ({ value: item, label: item }))}
                    placeholder="Pilih kategori"
                    searchPlaceholder="Cari kategori…"
                  />
                ) : (
                  <input
                    value={form.kategori}
                    onChange={(e) => setForm({ ...form, kategori: e.target.value })}
                    className="form-input"
                    required
                  />
                )}
              </Field>
            ) : null}
            <Field label="Satuan Jual" required>
              <input
                value={form.satuan}
                onChange={(e) => setForm({ ...form, satuan: e.target.value })}
                className="form-input"
                placeholder="Strip"
                required
              />
            </Field>
            <Field label="Satuan Beli" required>
              <select
                value={form.satuan_beli}
                onChange={(e) => setForm({ ...form, satuan_beli: e.target.value })}
                className="form-select"
                required
              >
                {pilihanSatuanBeli.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Isi per Kemasan" required hint="Unit jual per 1 beli">
              <input
                type="number"
                min="1"
                step="1"
                value={form.isi_per_kemasan}
                onChange={(e) => setForm({ ...form, isi_per_kemasan: e.target.value })}
                className="form-input"
                required
              />
            </Field>
            <Field label="Harga Jual (Rp)" required>
              <input
                type="number"
                min="0"
                value={form.harga_jual}
                onChange={(e) => setForm({ ...form, harga_jual: e.target.value })}
                className="form-input"
                required
              />
            </Field>
            {modal !== 'tambah' ? (
              <Field label="Stok Minimum" required>
                <input
                  type="number"
                  min="0"
                  value={form.stok_minimum}
                  onChange={(e) => setForm({ ...form, stok_minimum: e.target.value })}
                  className="form-input"
                  required
                />
              </Field>
            ) : null}
          </div>

          {modal === 'tambah' ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Stok Minimum" required>
                <input
                  type="number"
                  min="0"
                  value={form.stok_minimum}
                  onChange={(e) => setForm({ ...form, stok_minimum: e.target.value })}
                  className="form-input"
                  required
                />
              </Field>
              <Field label="Stok Awal" hint="Boleh 0 (opsional)">
                <input
                  type="number"
                  min="0"
                  value={form.stok_saat_ini}
                  onChange={(e) => setForm({ ...form, stok_saat_ini: e.target.value })}
                  className="form-input"
                />
              </Field>
            </div>
          ) : null}
          {formError ? (
            <p role="alert" className="text-body text-rose-400">
              {formError}
            </p>
          ) : null}
        </form>
      </Modal>

      <Modal
        open={modal === 'hapus'}
        title="Hapus Produk"
        subtitle="Tindakan ini tidak dapat dibatalkan."
        onClose={() => setModal(null)}
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" className="btn-secondary" onClick={() => setModal(null)}>
              Batal
            </button>
            <button type="button" onClick={hapus} className="btn-primary">
              Hapus Produk
            </button>
          </div>
        }
      >
        <p className="text-body text-ink-secondary">
          Hapus <span className="font-semibold text-ink-main">{form.nama_produk}</span> (
          {form.id_produk}) dari katalog?
        </p>
      </Modal>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </PageLayout>
  );
}
