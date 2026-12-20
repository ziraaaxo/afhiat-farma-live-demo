/**
 * Pencatatan Stok Keluar: alasan penjualan/kedaluwarsa/rusak/penyesuaian +
 * validasi against stok tersedia. Sesuai design/spec/stok-keluar.md.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowUpFromLine, Plus, RotateCcw } from 'lucide-react';
import { api } from '../api/client.js';
import { useGuide } from '../context/GuideContext.jsx';
import PageLayout from '../components/PageLayout.jsx';
import StatusDot from '../components/StatusDot.jsx';
import {
  EmptyState,
  Field,
  InfiniteScrollSentinel,
  Modal,
  SearchableSelect,
  SegmentedControl,
  TableActionButtons,
  Toast,
} from '../components/ui.jsx';

const BATCH_SIZE = 30;
const BATAS_DATA_BACKEND = 200; // limit maksimum yang diterima backend

const ALASAN = [
  { value: 'penjualan', label: 'Penjualan' },
  { value: 'kedaluwarsa', label: 'Kedaluwarsa' },
  { value: 'rusak', label: 'Rusak' },
  { value: 'penyesuaian', label: 'Penyesuaian' },
];

const TEMPLATE_KETERANGAN = {
  penjualan: 'Penjualan langsung apotek',
  kedaluwarsa: 'Obat kedaluwarsa - ditarik dari rak',
  rusak: 'Barang rusak - kemasan tidak layak jual',
  penyesuaian: 'Penyesuaian stok hasil opname',
};

const SATUAN_UMUM = ['Strip', 'Box', 'Botol', 'Pcs', 'Tube', 'Renteng', 'Roll', 'Sachet', 'Tablet', 'Kapsul', 'Unit'];

// Tanggal lokal perangkat (YYYY-MM-DD). toISOString() memakai UTC sehingga
// dini hari WIB/WITA bisa terbaca sebagai kemarin.
function hariIniLokal() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// Backend menyimpan keterangan non-penjualan dengan awalan "[alasan] ". Awalan dibuang
// untuk tampilan dan form edit supaya tidak tertulis ganda saat disimpan ulang.
const bersihkanKeterangan = (teks) => String(teks || '').replace(/^\[[^\]]*\]\s*/, '');

const ALASAN_EDIT = ALASAN.filter((a) => a.value !== 'penjualan');

const FORM_EDIT_KOSONG = {
  id: '',
  penjualan: false,
  id_produk: '',
  nama_produk: '',
  satuan: '',
  alasan_keluar: 'penyesuaian',
  keterangan_keluar: '',
  tanggal_pencatatan: '',
  jumlah_keluar: '',
  jumlah_awal: 0,
  stok_sekarang: 0,
};

const FORM_KOSONG = {
  id_produk: '',
  jumlah_keluar: '',
  satuan: '',
  tanggal_pencatatan: hariIniLokal(),
  alasan_keluar: 'penjualan',
  keterangan_keluar: '',
};

export default function StockOutView() {
  const guideCtx = useGuide();
  const [searchParams, setSearchParams] = useSearchParams();
  const [produk, setProduk] = useState([]);
  const [logSemua, setLogSemua] = useState([]);
  const [tanggalDari, setTanggalDari] = useState('');
  const [tanggalSampai, setTanggalSampai] = useState('');
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState(FORM_KOSONG);
  const [formError, setFormError] = useState('');
  const [toast, setToast] = useState(null);
  const [loading, setLoading] = useState(true);
  const [visibleCount, setVisibleCount] = useState(BATCH_SIZE);
  // Backend (/api/stock/...) hanya mendukung limit (maks. 200) + filter tanggal, tanpa page/meta.
  // Jadi data diambil sekali sesuai filter, lalu ditampilkan bertahap saat di-scroll.
  const log = useMemo(() => logSemua.slice(0, visibleCount), [logSemua, visibleCount]);
  const meta = { total: logSemua.length };
  const requestLogRef = useRef(0);
  const [aksi, setAksi] = useState(null);
  const [formEdit, setFormEdit] = useState(FORM_EDIT_KOSONG);
  const [formEditError, setFormEditError] = useState('');
  const hariIni = hariIniLokal();

  // Log dimuat terpisah dari daftar produk supaya kegagalan salah satunya tidak mengosongkan yang lain.
  // requestLogRef mencegah respons lama menimpa respons terbaru saat halaman/filter cepat berganti.
  const muatLog = useCallback(async () => {
    const requestId = requestLogRef.current + 1;
    requestLogRef.current = requestId;
    setLoading(true);
    try {
      const res = await api.get('/stock/keluar', {
        limit: BATAS_DATA_BACKEND,
        start_date: tanggalDari,
        end_date: tanggalSampai,
      });
      if (requestId !== requestLogRef.current) return;
      setLogSemua(res.data);
    } catch (err) {
      if (requestId !== requestLogRef.current) return;
      setToast({ tone: 'error', message: err.message });
    } finally {
      if (requestId === requestLogRef.current) setLoading(false);
    }
  }, [tanggalDari, tanggalSampai]);

  const muatProduk = useCallback(async () => {
    try {
      const res = await api.get('/products', { limit: 1000 });
      setProduk(res.data);
    } catch (err) {
      setToast({ tone: 'error', message: err.message });
    }
  }, []);

  useEffect(() => {
    muatLog();
  }, [muatLog]);

  useEffect(() => {
    muatProduk();
  }, [muatProduk]);

  // Setelah mencatat data baru: reset tampilan ke batch awal agar entri terbaru langsung terlihat.
  const muatDariAwal = useCallback(() => {
    setVisibleCount(BATCH_SIZE);
    muatLog();
    muatProduk();
  }, [muatLog, muatProduk]);

  useEffect(() => {
    if (searchParams.get('panduan') === 'buka') {
      const alasanParam = searchParams.get('alasan');
      const alasanValid = ALASAN.some((a) => a.value === alasanParam);
      if (!modal) {
        const alasanAwal = alasanValid ? alasanParam : FORM_KOSONG.alasan_keluar;
        setForm({
          ...FORM_KOSONG,
          tanggal_pencatatan: hariIniLokal(),
          alasan_keluar: alasanAwal,
          keterangan_keluar: alasanAwal === 'penjualan' ? '' : TEMPLATE_KETERANGAN[alasanAwal] || '',
        });
        setFormError('');
        setModal(true);
      } else if (alasanValid) {
        setForm((prev) => {
          const sedangPakaiTemplate =
            !prev.keterangan_keluar.trim() ||
            Object.values(TEMPLATE_KETERANGAN).includes(prev.keterangan_keluar);
          return {
            ...prev,
            alasan_keluar: alasanParam,
            keterangan_keluar: sedangPakaiTemplate
              ? alasanParam === 'penjualan'
                ? ''
                : TEMPLATE_KETERANGAN[alasanParam] || ''
              : prev.keterangan_keluar,
          };
        });
      }
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, modal]);

  const tutupModal = useCallback(() => {
    setModal(false);
    if (String(guideCtx?.currentStep?.target || '').startsWith('stok-keluar-')) {
      guideCtx.stopGuide();
    }
  }, [guideCtx]);

  const produkTerpilih = produk.find((p) => p.id_produk === form.id_produk);
  const opsiProduk = useMemo(
    () =>
      produk.map((item) => ({
        value: item.id_produk,
        label: `${item.id_produk} — ${item.nama_produk}`,
        sublabel: `Stok: ${item.stok_saat_ini} ${item.satuan}`,
      })),
    [produk]
  );
  const opsiSatuan = useMemo(
    () =>
      Array.from(
        new Set(
          [
            produkTerpilih?.satuan,
            produkTerpilih?.satuan_beli,
            form.satuan,
            ...SATUAN_UMUM,
          ].filter(Boolean)
        )
      ),
    [produkTerpilih, form.satuan]
  );
  const jumlah = Number(form.jumlah_keluar || 0);
  const simulasi =
    produkTerpilih && jumlah > 0 ? produkTerpilih.stok_saat_ini - jumlah : produkTerpilih?.stok_saat_ini ?? null;
  const melebihi = produkTerpilih ? jumlah > produkTerpilih.stok_saat_ini : false;

  const bukaEdit = (row) => {
    const penjualan = String(row.id).toUpperCase().startsWith('SALE-') || row.alasan_keluar === 'penjualan';
    setFormEdit({
      id: row.id,
      penjualan,
      id_produk: row.id_produk,
      nama_produk: row.nama_produk,
      satuan: row.satuan,
      alasan_keluar: ALASAN_EDIT.some((a) => a.value === row.alasan_keluar) ? row.alasan_keluar : 'penyesuaian',
      keterangan_keluar: penjualan ? '' : bersihkanKeterangan(row.keterangan_keluar),
      tanggal_pencatatan: row.tanggal_pencatatan || '',
      jumlah_keluar: String(row.jumlah_keluar ?? ''),
      jumlah_awal: Number(row.jumlah_keluar) || 0,
      stok_sekarang: Number(row.stok_sekarang) || 0,
    });
    setFormEditError('');
    setAksi('edit');
  };

  const bukaHapus = (row) => {
    setFormEdit({
      ...FORM_EDIT_KOSONG,
      id: row.id,
      penjualan: String(row.id).toUpperCase().startsWith('SALE-') || row.alasan_keluar === 'penjualan',
      nama_produk: row.nama_produk,
      satuan: row.satuan,
      jumlah_keluar: String(row.jumlah_keluar ?? ''),
      tanggal_pencatatan: row.tanggal_pencatatan || '',
    });
    setAksi('hapus');
  };

  const simpanEdit = async (event) => {
    event.preventDefault();
    setFormEditError('');
    const jumlah = Number(formEdit.jumlah_keluar);
    if (!formEdit.tanggal_pencatatan) {
      setFormEditError('Tanggal pencatatan wajib diisi.');
      return;
    }
    if (formEdit.tanggal_pencatatan > hariIniLokal()) {
      setFormEditError('Tanggal pencatatan tidak boleh melebihi hari ini.');
      return;
    }
    if (!Number.isInteger(jumlah) || jumlah <= 0) {
      setFormEditError('Jumlah keluar harus berupa bilangan bulat lebih dari 0 (tanpa tanda minus).');
      return;
    }
    const tambahan = jumlah - formEdit.jumlah_awal;
    if (tambahan > formEdit.stok_sekarang) {
      setFormEditError(
        `Penambahan jumlah keluar (${tambahan}) melebihi stok tersedia (${formEdit.stok_sekarang}).`
      );
      return;
    }
    const keterangan = formEdit.keterangan_keluar.trim();
    if (!formEdit.penjualan && !keterangan) {
      setFormEditError('Keterangan keluar wajib diisi.');
      return;
    }
    try {
      await api.put(`/stock/keluar/${encodeURIComponent(formEdit.id)}`, {
        tanggal_pencatatan: formEdit.tanggal_pencatatan,
        jumlah_keluar: jumlah,
        // Baris penjualan hanya bisa diubah tanggal dan jumlahnya; alasan & keterangan dikirim
        // hanya untuk rusak/kedaluwarsa/penyesuaian (selalu berpasangan agar kategori tidak bergeser).
        ...(formEdit.penjualan
          ? {}
          : { alasan_keluar: formEdit.alasan_keluar, keterangan_keluar: keterangan }),
      });
      setToast({ tone: 'success', message: 'Stok keluar berhasil diperbarui.' });
      setAksi(null);
      muatLog();
      muatProduk();
    } catch (err) {
      setFormEditError(err.message);
    }
  };

  const hapus = async () => {
    try {
      await api.del(`/stock/keluar/${encodeURIComponent(formEdit.id)}`);
      setToast({ tone: 'success', message: 'Stok keluar berhasil dihapus dan stok dikembalikan.' });
      setAksi(null);
      muatLog();
      muatProduk();
    } catch (err) {
      setToast({ tone: 'error', message: err.message });
    }
  };

  const simpan = async (event) => {
    event.preventDefault();
    setFormError('');
    if (!form.tanggal_pencatatan) {
      setFormError('Tanggal pencatatan wajib diisi.');
      return;
    }
    if (form.tanggal_pencatatan > hariIniLokal()) {
      setFormError('Tanggal pencatatan tidak boleh melebihi hari ini.');
      return;
    }
    const keteranganFinal =
      form.keterangan_keluar.trim() ||
      (form.alasan_keluar === 'penjualan' ? TEMPLATE_KETERANGAN.penjualan : '');
    if (form.alasan_keluar !== 'penjualan' && !keteranganFinal) {
      setFormError('Keterangan keluar wajib diisi.');
      return;
    }
    const jumlahInput = Number(form.jumlah_keluar);
    if (!Number.isInteger(jumlahInput) || jumlahInput <= 0) {
      setFormError('Jumlah keluar harus berupa bilangan bulat lebih dari 0 (tanpa tanda minus).');
      return;
    }
    if (produkTerpilih && jumlahInput > produkTerpilih.stok_saat_ini) {
      setFormError(`Jumlah keluar (${jumlahInput}) melebihi stok tersedia (${produkTerpilih.stok_saat_ini}).`);
      return;
    }
    try {
      await api.post('/stock/keluar', {
        id_produk: form.id_produk,
        jumlah_keluar: Number(form.jumlah_keluar),
        satuan: form.satuan,
        tanggal_pencatatan: form.tanggal_pencatatan,
        alasan_keluar: form.alasan_keluar,
        keterangan_keluar: keteranganFinal,
      });
      setToast({ tone: 'success', message: 'Stok keluar berhasil dicatat.' });
      tutupModal();
      setForm({ ...FORM_KOSONG, tanggal_pencatatan: hariIniLokal() });
      muatDariAwal();
    } catch (err) {
      setFormError(err.message);
    }
  };

  return (
    <PageLayout
      title="Stok Keluar"
      subtitle="Pengeluaran barang dengan alasan penjualan, kedaluwarsa, rusak, atau penyesuaian"
      actions={
        <button type="button" onClick={() => setModal(true)} className="btn-primary">
          <Plus size={16} strokeWidth={1.5} />
          Catat Pengeluaran
        </button>
      }
    >
      <div className="md:app-card md:overflow-hidden">
        <div className="mb-3 rounded-[20px] border border-white/[0.11] bg-canvas-surface/[0.86] p-4 shadow-card md:mb-0 md:flex md:flex-row md:items-center md:justify-between md:rounded-none md:border-0 md:border-b md:border-white/[0.08] md:bg-transparent md:px-5 md:py-3.5 md:shadow-none">
          <div className="flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-h3 font-bold text-ink-main">
              <ArrowUpFromLine size={18} strokeWidth={1.5} className="shrink-0 text-rose-400" />
              Riwayat Pengeluaran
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
              title="Belum ada pengeluaran stok"
              description="Catat stok keluar pertama kali melalui tombol Catat Pengeluaran."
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
                  <p className="shrink-0 whitespace-nowrap text-right text-[13px] font-bold text-rose-400">
                    -{row.jumlah_keluar} {row.satuan}
                  </p>
                </div>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <p className="min-w-0 truncate text-caption capitalize text-ink-muted">
                    {row.tanggal_pencatatan} • {row.alasan_keluar} • {bersihkanKeterangan(row.keterangan_keluar)}
                  </p>
                  <div className="shrink-0">
                    <TableActionButtons
                      editLabel={`Edit stok keluar ${row.nama_produk}`}
                      deleteLabel={`Hapus stok keluar ${row.nama_produk}`}
                      onEdit={() => bukaEdit(row)}
                      onDelete={() => bukaHapus(row)}
                    />
                  </div>
                </div>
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
                <th className="table-head px-2.5 py-2.5">IDProduk</th>
                <th className="table-head px-2.5 py-2.5">Nama Produk</th>
                <th className="table-head px-2.5 py-2.5">Jumlah Keluar</th>
                <th className="table-head px-2.5 py-2.5">Alasan</th>
                <th className="table-head px-2.5 py-2.5">Keterangan</th>
                <th className="table-head px-2.5 py-2.5">Stok Kini</th>
                <th className="table-head whitespace-nowrap py-2.5 pl-2.5 pr-4">Aksi</th>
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
                      title="Belum ada pengeluaran stok"
                      description="Catat stok keluar pertama kali melalui tombol Catat Pengeluaran."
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
                    <td className="table-cell px-4">{row.tanggal_pencatatan}</td>
                    <td className="table-cell px-4 text-ink-muted">{row.id_produk}</td>
                    <td className="table-cell px-4 font-semibold text-ink-main">{row.nama_produk}</td>
                    <td className="table-cell px-4 font-semibold text-rose-400">
                      -{row.jumlah_keluar} {row.satuan}
                    </td>
                    <td className="table-cell px-4 capitalize">{row.alasan_keluar}</td>
                    <td className="table-cell px-4">{bersihkanKeterangan(row.keterangan_keluar)}</td>
                    <td className="table-cell px-4">
                      <StatusDot
                        tone={row.stok_sekarang !== null && row.stok_sekarang < 5 ? 'attention' : 'neutral'}
                        label={`${row.stok_sekarang ?? '-'} ${row.satuan}`}
                      />
                    </td>
                    <td className="table-cell whitespace-nowrap py-2.5 pl-2.5 pr-4">
                      <TableActionButtons
                        editLabel={`Edit stok keluar ${row.nama_produk}`}
                        deleteLabel={`Hapus stok keluar ${row.nama_produk}`}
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

      <Modal
        open={modal}
        title="Catat Stok Keluar"
        subtitle="Jumlah keluar tidak boleh melebihi stok tersedia."
        onClose={tutupModal}
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" className="btn-secondary" onClick={tutupModal}>
              Batal
            </button>
            <button type="submit" form="form-stok-keluar" data-guide-target="stok-keluar-simpan" className="btn-primary">
              Simpan Stok Keluar
            </button>
          </div>
        }
      >
        <form
          id="form-stok-keluar"
          onSubmit={simpan}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && e.target.tagName === 'INPUT') {
              e.preventDefault();
            }
          }}
          className="space-y-4"
          noValidate
        >
          <Field label="Produk" required hint={produkTerpilih ? `Stok tersedia: ${produkTerpilih.stok_saat_ini} ${produkTerpilih.satuan}` : undefined}>
            <SearchableSelect
              data-guide-target="stok-keluar-produk"
              value={form.id_produk}
              onChange={(val) => {
                const item = produk.find((p) => p.id_produk === val);
                setForm({
                  ...form,
                  id_produk: val,
                  satuan: item ? item.satuan : form.satuan,
                });
              }}
              options={opsiProduk}
              placeholder="Pilih produk"
              searchPlaceholder="Cari ID atau nama produk…"
            />
          </Field>

          <div data-guide-target="stok-keluar-alasan">
            <span className="form-label">Alasan Keluar</span>
            <SegmentedControl
              value={form.alasan_keluar}
              onChange={(value) => {
                const sedangPakaiTemplate =
                  !form.keterangan_keluar.trim() ||
                  Object.values(TEMPLATE_KETERANGAN).includes(form.keterangan_keluar);
                setForm({
                  ...form,
                  alasan_keluar: value,
                  keterangan_keluar: sedangPakaiTemplate
                    ? value === 'penjualan'
                      ? ''
                      : TEMPLATE_KETERANGAN[value] || ''
                    : form.keterangan_keluar,
                });
              }}
              options={ALASAN.map((a) => ({ value: a.value, label: a.label }))}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Jumlah Keluar" required hint="0 < jumlah <= stok tersedia">
              <input
                data-guide-target="stok-keluar-jumlah"
                type="number"
                min="1"
                step="1"
                value={form.jumlah_keluar}
                onChange={(e) => setForm({ ...form, jumlah_keluar: e.target.value })}
                className="form-input"
                required
              />
            </Field>
            <Field label="Satuan" required hint="Otomatis dari produk (dapat diubah)">
              <select
                value={form.satuan}
                onChange={(e) => setForm({ ...form, satuan: e.target.value })}
                className="form-select"
                required
              >
                <option value="" disabled>Pilih satuan</option>
                {opsiSatuan.map((sat) => (
                  <option key={sat} value={sat}>
                    {sat}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Tanggal Pencatatan" required hint={`Maksimal hari ini (${hariIni})`}>
              <input
                type="date"
                max={hariIni}
                value={form.tanggal_pencatatan}
                onChange={(e) => setForm({ ...form, tanggal_pencatatan: e.target.value })}
                className="form-input"
                required
              />
            </Field>
            <Field
              label="Keterangan Keluar"
              required={form.alasan_keluar !== 'penjualan'}
              hint={
                form.alasan_keluar === 'penjualan'
                  ? 'Opsional untuk alasan penjualan'
                  : 'Terisi otomatis sesuai alasan (bisa diedit)'
              }
            >
              <input
                data-guide-target="stok-keluar-keterangan"
                value={form.keterangan_keluar}
                onChange={(e) => setForm({ ...form, keterangan_keluar: e.target.value })}
                className="form-input"
                placeholder={
                  form.alasan_keluar === 'penjualan'
                    ? 'Opsional (misal: Penjualan langsung apotek)'
                    : 'Contoh: Barang rusak - kemasan penyok'
                }
                required={form.alasan_keluar !== 'penjualan'}
              />
            </Field>
          </div>

          <div className="rounded-md border border-white/[0.08] bg-white/[0.04] px-4 py-3">
            <p className="text-caption text-ink-muted">Simulasi pengurangan stok otomatis</p>
            <p className="mt-1 text-body font-semibold text-ink-main">
              {produkTerpilih
                ? `${produkTerpilih.nama_produk}: ${produkTerpilih.stok_saat_ini} → ${simulasi} ${produkTerpilih.satuan}`
                : 'Pilih produk untuk melihat simulasi stok.'}
            </p>
            {melebihi ? (
              <p className="mt-1 text-caption text-rose-400">
                Jumlah keluar melebihi stok yang tersedia.
              </p>
            ) : null}
          </div>

          {formError ? (
            <p role="alert" className="text-body text-rose-400">
              {formError}
            </p>
          ) : null}
        </form>
      </Modal>

      <Modal
        open={aksi === 'edit'}
        title="Edit Stok Keluar"
        subtitle="Penambahan jumlah tidak boleh melebihi stok tersedia."
        onClose={() => setAksi(null)}
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" className="btn-secondary" onClick={() => setAksi(null)}>
              Batal
            </button>
            <button type="submit" form="form-edit-stok-keluar" className="btn-primary">
              Simpan Perubahan
            </button>
          </div>
        }
      >
        <form
          id="form-edit-stok-keluar"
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
            <p className="mt-1 text-caption text-ink-muted">
              Stok tersedia: {formEdit.stok_sekarang} {formEdit.satuan}
            </p>
          </div>

          <div>
            <span className="form-label">Alasan Keluar</span>
            {formEdit.penjualan ? (
              <div className="rounded-md border border-white/[0.08] bg-white/[0.04] px-4 py-2.5 text-body text-ink-secondary">
                Penjualan
                <span className="ml-2 text-caption text-ink-muted">(alasan penjualan tidak dapat diubah)</span>
              </div>
            ) : (
              <SegmentedControl
                value={formEdit.alasan_keluar}
                onChange={(value) => setFormEdit({ ...formEdit, alasan_keluar: value })}
                options={ALASAN_EDIT.map((a) => ({ value: a.value, label: a.label }))}
              />
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field
              label="Tgl Pencatatan"
              required
              htmlFor="edit-stok-keluar-tanggal"
              hint={`Maksimal hari ini (${hariIni})`}
            >
              <input
                id="edit-stok-keluar-tanggal"
                type="date"
                max={hariIni}
                value={formEdit.tanggal_pencatatan}
                onChange={(e) => setFormEdit({ ...formEdit, tanggal_pencatatan: e.target.value })}
                className="form-input"
                required
              />
            </Field>
            <Field
              label="Jumlah Keluar"
              required
              htmlFor="edit-stok-keluar-jumlah"
              hint={formEdit.satuan ? `Satuan: ${formEdit.satuan}` : undefined}
            >
              <input
                id="edit-stok-keluar-jumlah"
                type="number"
                min="1"
                step="1"
                value={formEdit.jumlah_keluar}
                onChange={(e) => setFormEdit({ ...formEdit, jumlah_keluar: e.target.value })}
                className="form-input"
                required
              />
            </Field>
            {formEdit.penjualan ? null : (
              <div className="sm:col-span-2">
                <Field label="Keterangan Keluar" required htmlFor="edit-stok-keluar-keterangan">
                  <input
                    id="edit-stok-keluar-keterangan"
                    value={formEdit.keterangan_keluar}
                    onChange={(e) => setFormEdit({ ...formEdit, keterangan_keluar: e.target.value })}
                    className="form-input"
                    placeholder="Contoh: Barang rusak - kemasan penyok"
                    required
                  />
                </Field>
              </div>
            )}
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
        title="Hapus Stok Keluar"
        subtitle="Tindakan ini tidak dapat dibatalkan."
        onClose={() => setAksi(null)}
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" className="btn-secondary" onClick={() => setAksi(null)}>
              Batal
            </button>
            <button type="button" onClick={hapus} className="btn-primary">
              Hapus Stok Keluar
            </button>
          </div>
        }
      >
        <p className="text-body text-ink-secondary">
          Hapus catatan stok keluar <span className="font-semibold text-ink-main">{formEdit.nama_produk}</span> (-
          {formEdit.jumlah_keluar} {formEdit.satuan}, {formEdit.tanggal_pencatatan})? Stok produk akan bertambah
          kembali sebesar jumlah tersebut.
        </p>
      </Modal>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </PageLayout>
  );
}