/**
 * Pencatatan Stok Masuk: form penerimaan dari supplier (dengan Scan Nota AI) + log penerimaan.
 * Sesuai design/spec/stok-masuk.md.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowDownToLine, Image as ImageIcon, Plus, RotateCcw } from 'lucide-react';
import { api } from '../api/client.js';
import { useGuide } from '../context/GuideContext.jsx';
import PageLayout from '../components/PageLayout.jsx';
import StatusDot from '../components/StatusDot.jsx';
import StockInModal from '../components/StockInModal.jsx';
import {
  EmptyState,
  Field,
  InfiniteScrollSentinel,
  Modal,
  SearchableSelect,
  TableActionButtons,
  Toast,
} from '../components/ui.jsx';

const BATCH_SIZE = 30;
const BATAS_DATA_BACKEND = 200; // limit maksimum yang diterima backend

// Tanggal lokal perangkat (YYYY-MM-DD). toISOString() memakai UTC sehingga
// dini hari WIB/WITA bisa terbaca sebagai kemarin.
function hariIniLokal() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// Data awal dari dataset tidak punya invoice. Untuk baris seperti itu backend mengirim
// supplier_id = null dan mengisi tanggal_pencatatan dengan tanggal HARI INI (bukan tanggal asli),
// sehingga tanggalnya berubah tiap hari. Backend juga mengabaikan perubahan supplier/tanggal
// pada baris tanpa invoice, jadi keduanya tidak boleh ditampilkan atau diedit dari sini.
const tanpaInvoice = (row) => row?.supplier_id == null;
const tanggalAsli = (row) => (tanpaInvoice(row) ? '' : row?.tanggal_pencatatan || '');

// Backend mengurutkan stok masuk menurut urutan input (id terbaru di atas), bukan menurut tanggal,
// sehingga catatan bertanggal lama yang baru diinput tampil di atas tanggal yang lebih baru.
// Di tabel: tanggal pencatatan terbaru di atas, baris tanpa tanggal di paling bawah, dan jika
// tanggalnya sama, yang lebih baru diinput (id lebih besar) di atas.
const urutkanStokMasuk = (rows) =>
  [...rows].sort((a, b) => {
    const ta = tanggalAsli(a);
    const tb = tanggalAsli(b);
    if (ta !== tb) {
      if (!ta) return 1;
      if (!tb) return -1;
      return ta < tb ? 1 : -1;
    }
    return Number(b.id) - Number(a.id);
  });

const FORM_EDIT_KOSONG = {
  id: '',
  id_produk: '',
  nama_produk: '',
  satuan: '',
  nama_supplier: '',
  tanggal_pencatatan: '',
  jumlah_masuk: '',
  harga_beli: '',
  tanggal_kedaluwarsa: '',
  tanpa_invoice: false,
};

export default function StockInView() {
  const guideCtx = useGuide();
  const [searchParams, setSearchParams] = useSearchParams();
  const [produk, setProduk] = useState([]);
  const [supplier, setSupplier] = useState([]);
  const [logSemua, setLogSemua] = useState([]);
  const [tanggalDari, setTanggalDari] = useState('');
  const [tanggalSampai, setTanggalSampai] = useState('');
  const [visibleCount, setVisibleCount] = useState(BATCH_SIZE);
  // Backend (/api/stock/...) hanya mendukung limit (maks. 200) + filter tanggal, tanpa page/meta.
  // Jadi data diambil sekali sesuai filter, lalu ditampilkan bertahap saat di-scroll.
  const log = useMemo(() => logSemua.slice(0, visibleCount), [logSemua, visibleCount]);
  const meta = { total: logSemua.length };
  const requestLogRef = useRef(0);
  const [modal, setModal] = useState(false);
  const [toast, setToast] = useState(null);
  const [loading, setLoading] = useState(true);
  const [aksi, setAksi] = useState(null);
  const [formEdit, setFormEdit] = useState(FORM_EDIT_KOSONG);
  const [formEditError, setFormEditError] = useState('');
  const hariIni = hariIniLokal();

  // Log dimuat terpisah dari data referensi (produk/supplier) supaya kegagalan salah satunya
  // tidak membuat log ikut kosong. requestLogRef mencegah respons lama menimpa respons terbaru.
  const muatLog = useCallback(async () => {
    const requestId = requestLogRef.current + 1;
    requestLogRef.current = requestId;
    setLoading(true);
    try {
      const res = await api.get('/stock/masuk', {
        limit: BATAS_DATA_BACKEND,
        start_date: tanggalDari,
        end_date: tanggalSampai,
      });
      if (requestId !== requestLogRef.current) return;
      // Baris tanpa tanggal asli selalu "lolos" filter di backend (tanggalnya diisi hari ini),
      // jadi saat filter tanggal aktif baris itu dikeluarkan agar hasil filter tidak menyesatkan.
      const adaFilter = Boolean(tanggalDari || tanggalSampai);
      const data = adaFilter ? res.data.filter((r) => !tanpaInvoice(r)) : res.data;
      setLogSemua(urutkanStokMasuk(data));
    } catch (err) {
      if (requestId !== requestLogRef.current) return;
      setToast({ tone: 'error', message: err.message });
    } finally {
      if (requestId === requestLogRef.current) setLoading(false);
    }
  }, [tanggalDari, tanggalSampai]);

  const muatReferensi = useCallback(async () => {
    try {
      const [resProduk, resSupplier] = await Promise.all([
        api.get('/products', { limit: 1000 }),
        api.get('/suppliers'),
      ]);
      setProduk(resProduk.data);
      setSupplier(resSupplier.data);
    } catch (err) {
      setToast({ tone: 'error', message: err.message });
    }
  }, []);

  useEffect(() => {
    muatLog();
  }, [muatLog]);

  useEffect(() => {
    muatReferensi();
  }, [muatReferensi]);

  const muat = useCallback(() => {
    muatLog();
    muatReferensi();
  }, [muatLog, muatReferensi]);

  // Setelah mencatat data baru: reset tampilan ke batch awal agar entri terbaru langsung terlihat.
  const muatDariAwal = useCallback(() => {
    setVisibleCount(BATCH_SIZE);
    muatLog();
    muatReferensi();
  }, [muatLog, muatReferensi]);

  useEffect(() => {
    if (searchParams.get('panduan') === 'buka') {
      setModal(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const tutupModal = useCallback(() => {
    setModal(false);
    if (String(guideCtx?.currentStep?.target || '').startsWith('stok-masuk-')) {
      guideCtx.stopGuide();
    }
  }, [guideCtx]);

  const opsiSupplierEdit = useMemo(() => {
    const opsi = supplier.map((item) => ({
      value: item.nama_supplier,
      label: `${item.nama_supplier} (Lead Time: ${item.lead_time_hari} Hari)`,
    }));
    if (formEdit.nama_supplier && !opsi.some((o) => o.value === formEdit.nama_supplier)) {
      opsi.unshift({ value: formEdit.nama_supplier, label: formEdit.nama_supplier });
    }
    return opsi;
  }, [supplier, formEdit.nama_supplier]);

  const bukaEdit = (row) => {
    setFormEdit({
      id: row.id,
      id_produk: row.id_produk,
      nama_produk: row.nama_produk,
      satuan: row.satuan,
      nama_supplier: tanpaInvoice(row) ? '' : row.nama_supplier || '',
      tanggal_pencatatan: tanggalAsli(row),
      jumlah_masuk: String(row.jumlah_masuk ?? ''),
      harga_beli: String(row.harga_beli ?? row.buy_price ?? 0),
      tanggal_kedaluwarsa: row.tanggal_kedaluwarsa || '',
      tanpa_invoice: tanpaInvoice(row),
    });
    setFormEditError('');
    setAksi('edit');
  };

  const bukaHapus = (row) => {
    setFormEdit({
      ...FORM_EDIT_KOSONG,
      id: row.id,
      nama_produk: row.nama_produk,
      satuan: row.satuan,
      jumlah_masuk: String(row.jumlah_masuk ?? ''),
      tanggal_pencatatan: tanggalAsli(row),
    });
    setAksi('hapus');
  };

  const simpanEdit = async (event) => {
    event.preventDefault();
    setFormEditError('');
    const jumlah = Number(formEdit.jumlah_masuk);
    const harga = Number(formEdit.harga_beli || 0);
    if (!formEdit.tanpa_invoice) {
      if (!formEdit.nama_supplier) {
        setFormEditError('Supplier wajib dipilih.');
        return;
      }
      if (!formEdit.tanggal_pencatatan) {
        setFormEditError('Tanggal pencatatan wajib diisi.');
        return;
      }
      if (formEdit.tanggal_pencatatan > hariIniLokal()) {
        setFormEditError('Tanggal masuk tidak boleh melebihi hari ini.');
        return;
      }
    }
    if (!Number.isFinite(jumlah) || jumlah <= 0) {
      setFormEditError('Jumlah stok masuk harus lebih dari 0.');
      return;
    }
    if (!Number.isFinite(harga) || harga < 0) {
      setFormEditError('Harga beli harus berupa angka >= 0.');
      return;
    }
    try {
      await api.put(`/stock/masuk/${formEdit.id}`, {
        ...(formEdit.tanpa_invoice
          ? {}
          : {
              nama_supplier: formEdit.nama_supplier,
              tanggal_pencatatan: formEdit.tanggal_pencatatan,
            }),
        jumlah_masuk: jumlah,
        harga_beli: harga,
        ...(formEdit.tanggal_kedaluwarsa ? { tanggal_kedaluwarsa: formEdit.tanggal_kedaluwarsa } : {}),
      });
      setToast({ tone: 'success', message: 'Stok masuk berhasil diperbarui.' });
      setAksi(null);
      muat();
    } catch (err) {
      setFormEditError(err.message);
    }
  };

  const hapus = async () => {
    try {
      await api.del(`/stock/masuk/${formEdit.id}`);
      setToast({ tone: 'success', message: 'Stok masuk berhasil dihapus.' });
      setAksi(null);
      muat();
    } catch (err) {
      setToast({ tone: 'error', message: err.message });
    }
  };

  return (
    <PageLayout
      title="Stok Masuk"
      subtitle="Catat obat masuk dari supplier (manual atau scan nota) • Stok bertambah otomatis"
      actions={
        <button type="button" onClick={() => setModal(true)} className="btn-primary">
          <Plus size={16} strokeWidth={1.5} />
          Tambah Stok
        </button>
      }
    >
      <div className="md:app-card md:overflow-hidden">
        <div className="mb-3 rounded-[20px] border border-white/[0.11] bg-canvas-surface/[0.86] p-4 shadow-card md:mb-0 md:flex md:flex-row md:items-center md:justify-between md:rounded-none md:border-0 md:border-b md:border-white/[0.08] md:bg-transparent md:px-5 md:py-3.5 md:shadow-none">
          <div className="flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-h3 font-bold text-ink-main">
              <ArrowDownToLine size={18} strokeWidth={1.5} className="shrink-0 text-rose-400" />
              Riwayat Penerimaan
            </h2>
            <span className="shrink-0 rounded-full border border-white/[0.1] bg-white/[0.05] px-2.5 py-0.5 text-caption font-medium text-ink-secondary tabular-nums md:hidden">
              {meta.total} entri
            </span>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2 md:mt-0">
            <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center">
              <label className="flex min-w-0 flex-col gap-0.5 rounded-lg border border-white/[0.1] bg-white/[0.04] px-2.5 py-1.5 text-caption sm:flex-row sm:items-center sm:gap-1.5">
                <span className="shrink-0 text-[11px] font-medium text-ink-muted sm:text-caption sm:font-normal">Dari</span>
                <input
                  type="date"
                  aria-label="Filter dari tanggal"
                  value={tanggalDari}
                  max={tanggalSampai || undefined}
                  onChange={(e) => {
                    setTanggalDari(e.target.value);
                    setVisibleCount(BATCH_SIZE);
                  }}
                  className="w-full min-w-0 bg-transparent text-caption text-ink-main focus:outline-none sm:w-auto sm:flex-1"
                />
              </label>
              <label className="flex min-w-0 flex-col gap-0.5 rounded-lg border border-white/[0.1] bg-white/[0.04] px-2.5 py-1.5 text-caption sm:flex-row sm:items-center sm:gap-1.5">
                <span className="shrink-0 text-[11px] font-medium text-ink-muted sm:text-caption sm:font-normal">Sampai</span>
                <input
                  type="date"
                  aria-label="Filter sampai tanggal"
                  value={tanggalSampai}
                  min={tanggalDari || undefined}
                  onChange={(e) => {
                    setTanggalSampai(e.target.value);
                    setVisibleCount(BATCH_SIZE);
                  }}
                  className="w-full min-w-0 bg-transparent text-caption text-ink-main focus:outline-none sm:w-auto sm:flex-1"
                />
              </label>
            </div>
            {tanggalDari || tanggalSampai ? (
              <button
                type="button"
                onClick={() => {
                  setTanggalDari('');
                  setTanggalSampai('');
                  setVisibleCount(BATCH_SIZE);
                }}
                className="inline-flex h-8 items-center gap-1 rounded-md border border-white/[0.1] bg-white/[0.05] px-2.5 text-caption font-medium text-ink-secondary hover:bg-white/[0.1] hover:text-ink-main"
              >
                <RotateCcw size={12} strokeWidth={1.5} />
                Reset
              </button>
            ) : null}
            <span className="hidden shrink-0 text-caption text-ink-muted md:inline">{meta.total} entri</span>
          </div>
        </div>
        {/* Daftar kartu vertikal khusus mobile (< 768px) */}
        <div className="space-y-2.5 md:hidden">
          {loading ? (
            <p className="py-6 text-center text-body text-ink-muted">Memuat log…</p>
          ) : log.length === 0 ? (
            <EmptyState
              title="Belum ada penerimaan stok"
              description="Catat stok masuk pertama kali melalui tombol Tambah Stok."
            />
          ) : (
            log.map((row) => (
              <article
                key={row.id}
                className="app-card px-3.5 py-3"
                style={{ contentVisibility: 'auto', containIntrinsicSize: '76px' }}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <p className="min-w-0 truncate text-body font-semibold text-ink-main">
                    {row.id_produk} • {row.nama_produk}
                  </p>
                  <p className="shrink-0 whitespace-nowrap text-right text-[13px] font-bold text-emerald-400">
                    +{row.jumlah_masuk} {row.satuan}
                  </p>
                </div>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <p className="min-w-0 truncate text-caption text-ink-muted">
                    {tanggalAsli(row) || 'Tanggal belum tercatat'} • {row.nama_supplier}
                    {row.tanggal_kedaluwarsa ? ` • ED ${row.tanggal_kedaluwarsa}` : ''}
                    {row.foto_bukti ? ' • Nota terlampir' : ''}
                  </p>
                  <div className="shrink-0">
                    <TableActionButtons
                      editLabel={`Edit stok masuk ${row.nama_produk}`}
                      deleteLabel={`Hapus stok masuk ${row.nama_produk}`}
                      onEdit={() => bukaEdit(row)}
                      onDelete={() => bukaHapus(row)}
                    />
                  </div>
                </div>
              </article>
            ))
          )}
        </div>

        {/* Tabel desktop (>= 768px) — header bersih tanpa kotak keliling */}
        <div className="hidden md:block">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-white/[0.08] bg-transparent">
                <th className="table-head py-3 pl-4 pr-2.5">Tanggal</th>
                <th className="table-head px-2.5 py-3">Supplier</th>
                <th className="table-head px-2.5 py-3">IDProduk</th>
                <th className="table-head px-2.5 py-3">Nama Produk</th>
                <th className="table-head px-2.5 py-3">Jumlah Masuk</th>
                <th className="table-head px-2.5 py-3">Kedaluwarsa</th>
                <th className="table-head px-2.5 py-3">Status</th>
                <th className="table-head whitespace-nowrap py-3 pl-2.5 pr-4">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-body text-ink-muted">
                    Memuat log…
                  </td>
                </tr>
              ) : log.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <EmptyState
                      title="Belum ada penerimaan stok"
                      description="Catat stok masuk pertama kali melalui tombol Tambah Stok."
                    />
                  </td>
                </tr>
              ) : (
                log.map((row) => (
                  <tr
                    key={row.id}
                    className="border-t border-white/[0.06]"
                    style={{ contentVisibility: 'auto', containIntrinsicSize: '48px' }}
                  >
                    <td className="table-cell px-4">
                      {tanggalAsli(row) || <span className="text-ink-muted">-</span>}
                    </td>
                    <td className="table-cell px-4">{row.nama_supplier}</td>
                    <td className="table-cell px-4 text-ink-muted">{row.id_produk}</td>
                    <td className="table-cell px-4 font-semibold text-ink-main">
                      <span className="inline-flex items-center gap-1.5">
                        <span>{row.nama_produk}</span>
                        {row.foto_bukti ? (
                          <ImageIcon
                            size={14}
                            strokeWidth={1.5}
                            className="shrink-0 text-ink-muted"
                            aria-label="Foto nota terlampir"
                          />
                        ) : null}
                      </span>
                    </td>
                    <td className="table-cell px-4 font-semibold text-emerald-400">
                      +{row.jumlah_masuk} {row.satuan}
                    </td>
                    <td className="table-cell px-4">{row.tanggal_kedaluwarsa || '-'}</td>
                    <td className="table-cell px-4">
                      <StatusDot tone="safe" label="Masuk" />
                    </td>
                    <td className="table-cell whitespace-nowrap py-2.5 pl-2.5 pr-4">
                      <TableActionButtons
                        editLabel={`Edit stok masuk ${row.nama_produk}`}
                        deleteLabel={`Hapus stok masuk ${row.nama_produk}`}
                        onEdit={() => bukaEdit(row)}
                        onDelete={() => bukaHapus(row)}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <InfiniteScrollSentinel
          hasMore={log.length < meta.total}
          onLoadMore={() => setVisibleCount((prev) => prev + BATCH_SIZE)}
          total={meta.total}
          shownCount={log.length}
          itemLabel="entri"
        />
      </div>

      <StockInModal
        open={modal}
        onClose={tutupModal}
        products={produk}
        suppliers={supplier}
        onSuccess={(count = 1) => {
          setToast({
            tone: 'success',
            message: count > 1 ? `${count} produk stok masuk berhasil dicatat.` : 'Stok masuk berhasil dicatat.',
          });
          muatDariAwal();
        }}
      />

      <Modal
        open={aksi === 'edit'}
        title="Edit Stok Masuk"
        subtitle="Jumlah tidak boleh kurang dari stok batch yang sudah terpakai."
        onClose={() => setAksi(null)}
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" className="btn-secondary" onClick={() => setAksi(null)}>
              Batal
            </button>
            <button type="submit" form="form-edit-stok-masuk" className="btn-primary">
              Simpan Perubahan
            </button>
          </div>
        }
      >
        <form
          id="form-edit-stok-masuk"
          onSubmit={simpanEdit}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && e.target.tagName === 'INPUT') {
              e.preventDefault();
            }
          }}
          className="space-y-4"
          noValidate
        >
          <div className="rounded-md border border-white/[0.08] bg-white/[0.04] px-4 py-3">
            <p className="text-caption text-ink-muted">Produk</p>
            <p className="mt-1 text-body font-semibold text-ink-main">
              {formEdit.id_produk} — {formEdit.nama_produk}
            </p>
          </div>

          {formEdit.tanpa_invoice ? (
            <div className="rounded-md border border-white/[0.08] bg-white/[0.04] px-4 py-3">
              <p className="text-caption text-ink-muted">
                Data awal dari dataset: supplier dan tanggal masuk belum tercatat dan tidak dapat
                diisi dari sini. Jumlah, harga beli, dan tanggal kedaluwarsa tetap bisa diubah.
              </p>
            </div>
          ) : (
            <Field label="Supplier" required>
              <SearchableSelect
                value={formEdit.nama_supplier}
                onChange={(val) => setFormEdit({ ...formEdit, nama_supplier: val })}
                options={opsiSupplierEdit}
                placeholder="Pilih supplier"
                searchPlaceholder="Cari nama supplier…"
              />
            </Field>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {!formEdit.tanpa_invoice ? (
              <Field
                label="Tgl Pencatatan / Masuk"
                required
                htmlFor="edit-stok-masuk-tanggal"
                hint={`Maksimal hari ini (${hariIni})`}
              >
                <input
                  id="edit-stok-masuk-tanggal"
                  type="date"
                  max={hariIni}
                  value={formEdit.tanggal_pencatatan}
                  onChange={(e) => setFormEdit({ ...formEdit, tanggal_pencatatan: e.target.value })}
                  className="form-input"
                  required
                />
              </Field>
            ) : null}
            <Field label="Tgl Kedaluwarsa" htmlFor="edit-stok-masuk-exp">
              <input
                id="edit-stok-masuk-exp"
                type="date"
                value={formEdit.tanggal_kedaluwarsa}
                onChange={(e) => setFormEdit({ ...formEdit, tanggal_kedaluwarsa: e.target.value })}
                className="form-input"
              />
            </Field>
            <Field
              label="Jumlah Masuk"
              required
              htmlFor="edit-stok-masuk-jumlah"
              hint={formEdit.satuan ? `Satuan: ${formEdit.satuan}` : undefined}
            >
              <input
                id="edit-stok-masuk-jumlah"
                type="number"
                min="1"
                step="1"
                value={formEdit.jumlah_masuk}
                onChange={(e) => setFormEdit({ ...formEdit, jumlah_masuk: e.target.value })}
                className="form-input"
                required
              />
            </Field>
            <Field label="Harga Beli" htmlFor="edit-stok-masuk-harga" hint="Per satuan, dalam Rp (opsional)">
              <input
                id="edit-stok-masuk-harga"
                type="number"
                min="0"
                step="1"
                value={formEdit.harga_beli}
                onChange={(e) => setFormEdit({ ...formEdit, harga_beli: e.target.value })}
                className="form-input"
              />
            </Field>
          </div>

          {formEditError ? (
            <p role="alert" className="text-body text-rose-400">
              {formEditError}
            </p>
          ) : null}
        </form>
      </Modal>

      <Modal
        open={aksi === 'hapus'}
        title="Hapus Stok Masuk"
        subtitle="Tindakan ini tidak dapat dibatalkan."
        onClose={() => setAksi(null)}
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" className="btn-secondary" onClick={() => setAksi(null)}>
              Batal
            </button>
            <button type="button" onClick={hapus} className="btn-primary">
              Hapus Stok Masuk
            </button>
          </div>
        }
      >
        <p className="text-body text-ink-secondary">
          Hapus catatan stok masuk <span className="font-semibold text-ink-main">{formEdit.nama_produk}</span> (+
          {formEdit.jumlah_masuk} {formEdit.satuan}
          {formEdit.tanggal_pencatatan ? `, ${formEdit.tanggal_pencatatan}` : ''})? Stok produk akan berkurang
          sebesar jumlah tersebut.
        </p>
      </Modal>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </PageLayout>
  );
}