/**
 * Modal Input Penerimaan Obat Baru dengan 3 bagian terpisah:
 * 1. Scan Nota / Struk Supplier (AI) — mendukung banyak produk dari hasil OCR
 * 2. Informasi Supplier (Supplier + Tanggal Pencatatan)
 * 3. Informasi Produk (daftar produk bernomor 1, 2, 3, ... yang dapat ditambah/hapus)
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Check, Loader2, Plus, Trash2, Upload, X } from 'lucide-react';
import { api } from '../api/client.js';
import { Field, Modal, SearchableSelect } from './ui.jsx';

let nextItemUid = 1;

function buatUid() {
  const uid = `row-${nextItemUid}`;
  nextItemUid += 1;
  return uid;
}

function getTodayLocal() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function normalisasiTanggal(val) {
  const raw = String(val || '').trim();
  if (!raw) return '';
  const isoMatch = raw.match(/^(\d{4})[-/](\d{2})[-/](\d{2})/);
  if (isoMatch) {
    const [, yyyy, mm, dd] = isoMatch;
    if (Number(mm) >= 1 && Number(mm) <= 12 && Number(dd) >= 1 && Number(dd) <= 31) {
      return `${yyyy}-${mm}-${dd}`;
    }
    return '';
  }
  const dmyMatch = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmyMatch) {
    const dd = dmyMatch[1].padStart(2, '0');
    const mm = dmyMatch[2].padStart(2, '0');
    const yyyy = dmyMatch[3];
    if (Number(mm) >= 1 && Number(mm) <= 12 && Number(dd) >= 1 && Number(dd) <= 31) {
      return `${yyyy}-${mm}-${dd}`;
    }
  }
  return '';
}

function buatItemProduk(prefill = null, products = []) {
  const idProdukRaw = String(prefill?.id_produk || '').trim().toUpperCase();
  const prod = idProdukRaw
    ? products.find((p) => String(p.id_produk || '').toUpperCase() === idProdukRaw)
    : null;

  let jumlahKemasan = '';
  if (
    prefill?.rekomendasi_beli !== undefined &&
    prefill?.rekomendasi_beli !== null &&
    Number(prefill.rekomendasi_beli) > 0
  ) {
    jumlahKemasan = String(
      Math.max(
        1,
        Math.ceil(Number(prefill.rekomendasi_beli) / Math.max(1, Number(prod?.isi_per_kemasan || 1)))
      )
    );
  } else if (
    prefill?.jumlah_kemasan !== undefined &&
    prefill?.jumlah_kemasan !== null &&
    String(prefill.jumlah_kemasan).trim() !== ''
  ) {
    jumlahKemasan = String(prefill.jumlah_kemasan);
  }

  const rawIsiPrefill = Number(prefill?.isi_per_kemasan || 0);

  return {
    _uid: buatUid(),
    _saved: false,
    _ocr_hint: '',
    id_produk: prod ? prod.id_produk : '',
    jumlah_kemasan: jumlahKemasan,
    satuan_masuk: prod
      ? prefill?.satuan_beli || prod.satuan_beli || prod.satuan || 'Box'
      : prefill?.satuan_beli || '',
    isi_per_kemasan:
      rawIsiPrefill > 0
        ? String(Math.max(1, Math.trunc(rawIsiPrefill)))
        : prod
          ? String(Math.max(1, Number(prod.isi_per_kemasan || 1)))
          : '',
    tanggal_kedaluwarsa: normalisasiTanggal(prefill?.tanggal_kedaluwarsa),
  };
}

function buatFormAwal(prefill = null, products = [], suppliers = []) {
  const today = getTodayLocal();
  const supNameRaw = String(prefill?.nama_supplier || '').trim().toLowerCase();
  const supIdRaw = prefill?.supplier_id;
  const matchedSup =
    (supIdRaw ? suppliers.find((s) => String(s.id) === String(supIdRaw)) : null) ||
    (supNameRaw
      ? suppliers.find((s) => String(s.nama_supplier || '').trim().toLowerCase() === supNameRaw)
      : null);
  const prefillTanggal = normalisasiTanggal(prefill?.tanggal_pencatatan);

  return {
    supplier_id: matchedSup ? String(matchedSup.id) : '',
    nama_supplier: matchedSup ? matchedSup.nama_supplier : prefill?.nama_supplier || '',
    tanggal_pencatatan: prefillTanggal && prefillTanggal <= today ? prefillTanggal : today,
    foto_bukti: '',
    foto_nama: '',
    items: [buatItemProduk(prefill, products)],
  };
}

function kompressGambar(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        resolve('');
        return;
      }
      const img = new Image();
      img.onload = () => {
        const renderScaled = (maxDim, quality) => {
          const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) return null;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          return canvas.toDataURL('image/jpeg', quality);
        };

        let result = renderScaled(1280, 0.82);
        if (result && result.length > 2000000) {
          result = renderScaled(960, 0.72);
        }
        resolve(result || dataUrl);
      };
      // Format tak didukung browser (mis. HEIC): jangan kirim file mentah yang bisa melebihi batas body server.
      img.onerror = () => resolve('');
      img.src = dataUrl;
    };
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
}

function ambilKandidatOcr(res) {
  if (Array.isArray(res?.items)) return res.items;
  if (Array.isArray(res?.detected_items)) return res.detected_items;
  if (Array.isArray(res?.detected)) return res.detected;
  if (Array.isArray(res?.detected?.items)) return res.detected.items;
  if (res?.detected && typeof res.detected === 'object') return [res.detected];
  return [];
}

// Backend selalu mengisi 2028-12-31 bila tanggal kedaluwarsa tidak terbaca; jangan tampilkan itu seolah hasil scan.
const KEDALUWARSA_PLACEHOLDER_BE = '2028-12-31';

function ekstrakItemsOcr(kandidatArray, products) {
  return kandidatArray
    .filter((entry) => entry && typeof entry === 'object')
    .map((entry) => {
      const namaCari = String(entry.nama_produk || entry.product_name || entry.nama || '')
        .trim()
        .toLowerCase();
      const idCari = String(entry.id_produk || '').trim().toUpperCase();

      const prod =
        products.find((p) => idCari && String(p.id_produk || '').toUpperCase() === idCari) ||
        products.find(
          (p) => namaCari && String(p.nama_produk || '').trim().toLowerCase() === namaCari
        ) ||
        (namaCari.length >= 6
          ? products.find((p) =>
              String(p.nama_produk || '').trim().toLowerCase().includes(namaCari)
            )
          : undefined);

      const idProduk = prod ? prod.id_produk : '';
      const rawLabel = String(
        entry.nama_produk || entry.product_name || entry.nama || entry.id_produk || ''
      ).trim();

      const qtyVal = entry.jumlah_kemasan ?? entry.jumlah_masuk ?? entry.qty ?? entry.jumlah;
      const hasQty = qtyVal !== undefined && qtyVal !== null && String(qtyVal).trim() !== '';
      const parsedQty = hasQty ? Number(qtyVal) : NaN;
      const jumlahKemasan = Number.isFinite(parsedQty) && parsedQty >= 0 ? String(parsedQty) : '';

      const satuanVal =
        entry.satuan_beli ||
        entry.satuan_masuk ||
        entry.satuan ||
        prod?.satuan_beli ||
        prod?.satuan ||
        'Box';

      const rawIsiEntry = Number(entry.isi_per_kemasan || 0);
      const rawIsiProd = Number(prod?.isi_per_kemasan || 0);
      const isiPerKemasan = prod
        ? String(
            Math.max(1, rawIsiProd > 0 ? Math.trunc(rawIsiProd) : rawIsiEntry > 0 ? Math.trunc(rawIsiEntry) : 1)
          )
        : rawIsiEntry > 0
          ? String(Math.trunc(rawIsiEntry))
          : '';

      return {
        _uid: buatUid(),
        _saved: false,
        _ocr_hint: !prod && rawLabel ? rawLabel : '',
        id_produk: idProduk,
        jumlah_kemasan: jumlahKemasan,
        satuan_masuk: prod ? satuanVal : entry.satuan_beli || entry.satuan_masuk || '',
        isi_per_kemasan: isiPerKemasan,
        tanggal_kedaluwarsa: (() => {
          const ed = normalisasiTanggal(entry.tanggal_kedaluwarsa || entry.expired_date);
          return ed === KEDALUWARSA_PLACEHOLDER_BE ? '' : ed;
        })(),
      };
    });
}

export default function StockInModal({
  open,
  onClose,
  onSuccess,
  products = [],
  suppliers = [],
  prefill = null,
}) {
  const [form, setForm] = useState(() => buatFormAwal(prefill, products, suppliers));
  const [scanning, setScanning] = useState(false);
  const [scanStatus, setScanStatus] = useState('');
  const [scanWarning, setScanWarning] = useState('');
  const [ocrSupplierHint, setOcrSupplierHint] = useState('');
  const [ocrTanggalHint, setOcrTanggalHint] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const hariIni = getTodayLocal();

  const wasOpenRef = useRef(false);
  const isMountedRef = useRef(true);
  const scanRequestIdRef = useRef(0);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      scanRequestIdRef.current += 1;
      setForm(buatFormAwal(prefill, products, suppliers));
      setScanStatus('');
      setScanWarning('');
      setOcrSupplierHint('');
      setOcrTanggalHint('');
      setFormError('');
      setScanning(false);
    } else if (!open && wasOpenRef.current) {
      scanRequestIdRef.current += 1;
    }
    wasOpenRef.current = open;
  }, [open, prefill, products, suppliers]);

  const jumlahTersimpan = useMemo(
    () => form.items.filter((it) => it._saved).length,
    [form.items]
  );
  const jumlahBelumTersimpan = form.items.length - jumlahTersimpan;
  const headerTerkunci = jumlahTersimpan > 0;

  const opsiProduk = useMemo(
    () =>
      products.map((item) => ({
        value: item.id_produk,
        label: `${item.id_produk} — ${item.nama_produk}`,
        sublabel: `Stok: ${item.stok_saat_ini ?? 0} ${item.satuan || 'Unit'}`,
      })),
    [products]
  );

  const opsiSupplier = useMemo(
    () =>
      suppliers.map((item) => ({
        value: String(item.id),
        label: `${item.nama_supplier} (Lead Time: ${item.lead_time_hari} Hari)`,
      })),
    [suppliers]
  );

  const ubahItem = (uid, patch) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((it) => (it._uid === uid && !it._saved ? { ...it, ...patch } : it)),
    }));
  };

  const tambahBarisProduk = () => {
    setForm((prev) => ({
      ...prev,
      items: [...prev.items, buatItemProduk(null, products)],
    }));
  };

  const hapusBarisProduk = (uid) => {
    setForm((prev) => {
      if (prev.items.length <= 1) return prev;
      const target = prev.items.find((it) => it._uid === uid);
      if (!target || target._saved) return prev;
      return {
        ...prev,
        items: prev.items.filter((it) => it._uid !== uid),
      };
    });
  };

  const handleClose = () => {
    if (submitting) return;
    if (jumlahTersimpan > 0) {
      onSuccess?.(jumlahTersimpan);
    }
    onClose();
  };

  const handlePhotoSelect = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || headerTerkunci) return;

    if (file.type && !file.type.startsWith('image/')) {
      setFormError('File yang dipilih bukan gambar. Gunakan format JPG, PNG, atau WebP.');
      return;
    }

    const requestId = scanRequestIdRef.current + 1;
    scanRequestIdRef.current = requestId;

    setFormError('');
    setScanStatus('');
    setScanWarning('');
    setOcrSupplierHint('');
    setOcrTanggalHint('');
    setScanning(true);

    try {
      const previewDataUrl = await kompressGambar(file);
      if (!isMountedRef.current || requestId !== scanRequestIdRef.current) return;
      if (!previewDataUrl) {
        throw new Error('Foto nota tidak bisa dibaca. Gunakan format JPG, PNG, atau WebP.');
      }

      const res = await api.post('/stock/scan-nota', {
        filename: file.name,
        image_data: previewDataUrl,
      });
      if (!isMountedRef.current || requestId !== scanRequestIdRef.current) return;

      const kandidatOcr = ambilKandidatOcr(res);
      const hasilItems = ekstrakItemsOcr(kandidatOcr, products);
      const adaProdukCocok = hasilItems.some((it) => it.id_produk);
      const headerInfo =
        (Array.isArray(res?.detected) ? res.detected[0] : res?.detected) ||
        kandidatOcr[0] ||
        {};

      const namaSupRaw = String(res?.nama_supplier || headerInfo?.nama_supplier || '').trim();
      const supIdRaw = res?.supplier_id || headerInfo?.supplier_id || '';
      const matchedSup =
        (supIdRaw ? suppliers.find((s) => String(s.id) === String(supIdRaw)) : null) ||
        (namaSupRaw
          ? suppliers.find(
              (s) => String(s.nama_supplier || '').trim().toLowerCase() === namaSupRaw.toLowerCase()
            )
          : null);

      const tanggalNota = normalisasiTanggal(
        res?.tanggal_pencatatan || headerInfo?.tanggal_pencatatan
      );
      const today = getTodayLocal();
      const tanggalNotaValid = tanggalNota && tanggalNota <= today ? tanggalNota : '';
      const tanggalNotaMasaDepan = tanggalNota && tanggalNota > today ? tanggalNota : '';

      setForm((prev) => ({
        ...prev,
        supplier_id: matchedSup ? String(matchedSup.id) : prev.supplier_id,
        nama_supplier: matchedSup ? matchedSup.nama_supplier : prev.nama_supplier,
        tanggal_pencatatan: tanggalNotaValid || prev.tanggal_pencatatan,
        foto_bukti: previewDataUrl,
        foto_nama: file.name,
        items: adaProdukCocok ? hasilItems : prev.items,
      }));

      if (!matchedSup && (namaSupRaw || supIdRaw)) {
        setOcrSupplierHint(namaSupRaw || `ID ${supIdRaw}`);
      }
      if (tanggalNotaMasaDepan) {
        setOcrTanggalHint(tanggalNotaMasaDepan);
      }

      if (adaProdukCocok) {
        const unmatchedCount = hasilItems.filter((it) => !it.id_produk).length;
        setScanStatus(
          res?.message ||
            (unmatchedCount > 0
              ? `Terbaca AI: ${hasilItems.length} item (${unmatchedCount} perlu dipilih manual) — silakan periksa sebelum simpan`
              : `Terbaca AI: ${hasilItems.length} item dari nota — silakan periksa sebelum simpan`)
        );
      } else if (hasilItems.length > 0) {
        const petunjuk = (hasilItems.find((it) => it._ocr_hint)?._ocr_hint || '').slice(0, 40);
        setScanWarning(
          `Nota terbaca${petunjuk ? ` ("${petunjuk}")` : ''}, tetapi belum ada obat yang cocok dengan daftar produk. Silakan pilih produk secara manual.`
        );
      } else {
        setScanWarning(
          res?.message ||
            'Foto nota tersimpan, tetapi tidak ada item obat yang terbaca otomatis. Silakan isi produk secara manual.'
        );
      }
    } catch (err) {
      if (!isMountedRef.current || requestId !== scanRequestIdRef.current) return;
      setForm((prev) => ({ ...prev, foto_bukti: '', foto_nama: '' }));
      setScanStatus('');
      setScanWarning('');
      setOcrSupplierHint('');
      setOcrTanggalHint('');
      setFormError(err?.message || 'Gagal membaca foto nota.');
    } finally {
      if (isMountedRef.current && requestId === scanRequestIdRef.current) {
        setScanning(false);
      }
    }
  };

  const simpan = async (event) => {
    event.preventDefault();
    if (scanning || submitting) return;
    setFormError('');

    if (!form.nama_supplier) {
      setFormError('Supplier wajib dipilih.');
      return;
    }
    if (!form.tanggal_pencatatan) {
      setFormError('Tanggal pencatatan wajib diisi.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.tanggal_pencatatan)) {
      setFormError('Format tanggal pencatatan tidak valid.');
      return;
    }
    if (form.tanggal_pencatatan > getTodayLocal()) {
      setFormError('Tanggal masuk tidak boleh melebihi hari ini.');
      return;
    }

    for (let i = 0; i < form.items.length; i += 1) {
      const it = form.items[i];
      if (it._saved) continue;
      const nomor = i + 1;
      const prod = products.find((p) => p.id_produk === it.id_produk);
      if (!prod) {
        setFormError(`Produk #${nomor}: produk obat wajib dipilih dari daftar.`);
        return;
      }
      const qty = Number(it.jumlah_kemasan || 0);
      if (!Number.isInteger(qty) || qty <= 0) {
        setFormError(`Produk #${nomor}: jumlah masuk harus bilangan bulat lebih dari 0.`);
        return;
      }
      const isi = Number(it.isi_per_kemasan || 0);
      if (!Number.isInteger(isi) || isi <= 0) {
        setFormError(`Produk #${nomor}: isi per kemasan harus bilangan bulat lebih dari 0.`);
        return;
      }
    }

    setSubmitting(true);
    let berhasilBaru = 0;
    const sudahTersimpanAwal = form.items.filter((row) => row._saved).length;

    try {
      for (let i = 0; i < form.items.length; i += 1) {
        const it = form.items[i];
        if (it._saved) continue;

        const prod = products.find((p) => p.id_produk === it.id_produk);
        const satuanJual = prod?.satuan || 'Unit';
        const isi = Math.trunc(Number(it.isi_per_kemasan || 1));
        const qty = Math.trunc(Number(it.jumlah_kemasan || 0));

        try {
          await api.post('/stock/masuk', {
            id_produk: it.id_produk,
            supplier_id: form.supplier_id ? Number(form.supplier_id) : null,
            nama_supplier: form.nama_supplier,
            jumlah_masuk: qty * isi,
            satuan: satuanJual,
            tanggal_pencatatan: form.tanggal_pencatatan,
            tanggal_kedaluwarsa: it.tanggal_kedaluwarsa || null,
            foto_bukti: form.foto_bukti || null,
          });
          berhasilBaru += 1;
          setForm((prev) => ({
            ...prev,
            items: prev.items.map((row) =>
              row._uid === it._uid ? { ...row, _saved: true } : row
            ),
          }));
        } catch (err) {
          const totalSudahTersimpan = sudahTersimpanAwal + berhasilBaru;
          const pesanError = err?.message || 'Gagal menyimpan stok masuk.';
          setFormError(
            totalSudahTersimpan > 0
              ? `Produk #${i + 1} gagal disimpan (${pesanError}). ${totalSudahTersimpan} produk sebelumnya sudah tersimpan dan dikunci agar tidak ganda — perbaiki lalu klik Simpan lagi.`
              : `Produk #${i + 1} gagal disimpan: ${pesanError}`
          );
          return;
        }
      }

      onSuccess?.(form.items.length);
      onClose();
    } finally {
      if (isMountedRef.current) {
        setSubmitting(false);
      }
    }
  };

  const labelTombolSimpan = submitting
    ? 'Menyimpan…'
    : jumlahTersimpan > 0 && jumlahBelumTersimpan > 0
      ? `Simpan ${jumlahBelumTersimpan} Produk Tersisa`
      : form.items.length > 1
        ? `Simpan ${form.items.length} Produk Masuk`
        : 'Simpan Stok Masuk';

  return (
    <Modal
      open={open}
      title="Input Penerimaan Obat Baru"
      subtitle="Scan nota AI atau isi manual penerimaan barang dari supplier."
      onClose={handleClose}
      width="max-w-[740px]"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            className="btn-secondary"
            onClick={handleClose}
            disabled={submitting}
          >
            {jumlahTersimpan > 0 ? 'Tutup' : 'Batal'}
          </button>
          <button
            type="submit"
            form="form-stok-masuk"
            data-guide-target="stok-masuk-simpan"
            disabled={submitting || scanning || jumlahBelumTersimpan === 0}
            className="btn-primary"
          >
            {labelTombolSimpan}
          </button>
        </div>
      }
    >
      <form id="form-stok-masuk" onSubmit={simpan} className="space-y-4" noValidate>
        {/* Section 1: Scan Nota / Struk Supplier (AI) */}
        <section
          className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-4"
          data-guide-target="stok-masuk-scan-nota"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-body font-bold text-ink-main">1. Scan Nota / Struk Supplier (AI)</h3>
              <p className="mt-0.5 text-caption text-ink-muted">
                Foto nota untuk mengisi otomatis daftar obat, supplier, jumlah, dan tanggal.
              </p>
            </div>
            {form.foto_bukti && !headerTerkunci ? (
              <button
                type="button"
                aria-label="Hapus foto nota"
                onClick={() => {
                  setForm((prev) => ({ ...prev, foto_bukti: '', foto_nama: '' }));
                  setScanStatus('');
                  setScanWarning('');
                  setOcrSupplierHint('');
                  setOcrTanggalHint('');
                }}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-ink-muted hover:bg-white/[0.08] hover:text-ink-main"
              >
                <X size={14} strokeWidth={1.5} />
              </button>
            ) : null}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <label
              className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-md border border-white/[0.12] bg-white/[0.06] px-3 py-2 text-body font-semibold text-ink-main transition-colors duration-fast ${
                headerTerkunci || scanning
                  ? 'cursor-not-allowed opacity-50'
                  : 'cursor-pointer hover:bg-white/[0.12]'
              }`}
            >
              <Upload size={15} strokeWidth={1.5} />
              <span>Upload Foto</span>
              <input
                type="file"
                accept="image/*"
                disabled={headerTerkunci || scanning}
                onChange={handlePhotoSelect}
                className="sr-only"
              />
            </label>
            <label
              className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-md border border-white/[0.12] bg-white/[0.06] px-3 py-2 text-body font-semibold text-ink-main transition-colors duration-fast ${
                headerTerkunci || scanning
                  ? 'cursor-not-allowed opacity-50'
                  : 'cursor-pointer hover:bg-white/[0.12]'
              }`}
            >
              <Camera size={15} strokeWidth={1.5} />
              <span>Ambil Foto</span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                disabled={headerTerkunci || scanning}
                onChange={handlePhotoSelect}
                className="sr-only"
              />
            </label>
          </div>

          {scanning ? (
            <div className="mt-3 flex items-center gap-2 rounded-lg border border-white/[0.08] bg-white/[0.04] px-3 py-2 text-caption text-ink-secondary">
              <Loader2 size={14} strokeWidth={1.75} className="animate-spin text-rose-400" />
              <span>Memindai foto nota dengan AI…</span>
            </div>
          ) : null}

          {!scanning && scanWarning ? (
            <div className="mt-3 flex items-center gap-2.5 rounded-lg border border-amber-400/30 bg-amber-500/15 px-3 py-2">
              {form.foto_bukti && form.foto_bukti.startsWith('data:image/') ? (
                <img
                  src={form.foto_bukti}
                  alt="Pratinjau nota supplier"
                  className="h-9 w-9 shrink-0 rounded-md border border-white/[0.12] object-cover"
                />
              ) : null}
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 text-caption font-medium text-amber-200">
                  <span aria-hidden="true" className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                  <span>{scanWarning}</span>
                </p>
                {form.foto_nama ? (
                  <p className="mt-0.5 truncate text-[11px] text-ink-muted">{form.foto_nama}</p>
                ) : null}
              </div>
            </div>
          ) : null}

          {!scanning && !scanWarning && (scanStatus || form.foto_bukti) ? (
            <div className="mt-3 flex items-center gap-2.5 rounded-lg border border-emerald-400/30 bg-emerald-500/15 px-3 py-2">
              {form.foto_bukti && form.foto_bukti.startsWith('data:image/') ? (
                <img
                  src={form.foto_bukti}
                  alt="Pratinjau nota supplier"
                  className="h-9 w-9 shrink-0 rounded-md border border-white/[0.12] object-cover"
                />
              ) : null}
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 text-caption font-medium text-emerald-200">
                  <span aria-hidden="true" className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                  <span>{scanStatus || 'Foto nota terlampir — siap disimpan'}</span>
                </p>
                {form.foto_nama ? (
                  <p className="mt-0.5 truncate text-[11px] text-ink-muted">{form.foto_nama}</p>
                ) : null}
              </div>
            </div>
          ) : null}
        </section>

        {/* Section 2: Informasi Supplier */}
        <section
          className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-4"
          data-guide-target="stok-masuk-info-supplier"
        >
          <h3 className="mb-3 text-body font-bold text-ink-main">2. Informasi Supplier</h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field
              label="Supplier / Pemasok"
              required
              hint={
                ocrSupplierHint
                  ? `Dari nota: "${ocrSupplierHint}" belum cocok — silakan pilih dari daftar.`
                  : undefined
              }
            >
              <SearchableSelect
                data-guide-target="stok-masuk-supplier-select"
                value={form.supplier_id}
                disabled={headerTerkunci}
                onChange={(val) => {
                  const item = suppliers.find((s) => s.id === Number(val));
                  setOcrSupplierHint('');
                  setForm((prev) => ({
                    ...prev,
                    supplier_id: val,
                    nama_supplier: item ? item.nama_supplier : '',
                  }));
                }}
                options={opsiSupplier}
                placeholder="Pilih supplier"
                searchPlaceholder="Cari nama supplier…"
              />
            </Field>
            <Field
              label="Tgl Pencatatan / Masuk"
              required
              htmlFor="stok-masuk-tanggal"
              hint={
                ocrTanggalHint
                  ? `Tanggal dari nota (${ocrTanggalHint}) melebihi hari ini — diabaikan, silakan periksa tanggal.`
                  : `Maksimal hari ini (${hariIni})`
              }
            >
              <input
                id="stok-masuk-tanggal"
                type="date"
                max={hariIni}
                value={form.tanggal_pencatatan}
                disabled={headerTerkunci}
                onChange={(e) => {
                  setOcrTanggalHint('');
                  setForm((prev) => ({ ...prev, tanggal_pencatatan: e.target.value }));
                }}
                className="form-input disabled:cursor-not-allowed disabled:opacity-60"
                required
              />
            </Field>
          </div>
        </section>

        {/* Section 3: Informasi Produk */}
        <section className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-body font-bold text-ink-main">
                3. Informasi Produk ({form.items.length})
              </h3>
              <p className="mt-0.5 text-caption text-ink-muted">
                Periksa atau tambah produk yang diterima dari nota.
              </p>
            </div>
            <button
              type="button"
              onClick={tambahBarisProduk}
              disabled={submitting}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md border border-white/[0.12] bg-white/[0.06] px-3 text-caption font-semibold text-ink-main transition-colors hover:bg-white/[0.12] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus size={14} strokeWidth={1.75} />
              Tambah Produk
            </button>
          </div>

          <div className="space-y-3">
            {form.items.map((item, idx) => {
              const produkTerpilih = products.find((p) => p.id_produk === item.id_produk);
              const satuanJual = produkTerpilih?.satuan || 'Unit';
              const satuanAktif = produkTerpilih
                ? item.satuan_masuk || produkTerpilih.satuan_beli || 'Box'
                : '';
              const isiPerKemasanInput = Number(item.isi_per_kemasan || 0);
              const faktorKonversi = isiPerKemasanInput > 0 ? Math.trunc(isiPerKemasanInput) : 0;
              const jumlahInput = Number(item.jumlah_kemasan || 0);
              const totalUnitMasuk =
                jumlahInput > 0 && faktorKonversi > 0 ? Math.trunc(jumlahInput * faktorKonversi) : 0;
              const stokDasar = Number(produkTerpilih?.stok_saat_ini ?? 0);
              const simulasi =
                produkTerpilih && totalUnitMasuk > 0 ? stokDasar + totalUnitMasuk : stokDasar;
              const terkunci = item._saved || submitting;

              return (
                <div
                  key={item._uid}
                  className={`space-y-3 rounded-lg border p-3.5 ${
                    item._saved
                      ? 'border-emerald-400/25 bg-emerald-500/[0.06]'
                      : 'border-white/[0.08] bg-white/[0.02]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 text-caption font-bold text-ink-main">
                        <span
                          className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${
                            item._saved
                              ? 'bg-emerald-500/25 text-emerald-300'
                              : 'bg-brand/25 text-rose-300'
                          }`}
                        >
                          {item._saved ? <Check size={12} strokeWidth={2.5} /> : idx + 1}
                        </span>
                        Produk {idx + 1}
                      </span>
                      {item._saved ? (
                        <span className="rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                          Tersimpan
                        </span>
                      ) : null}
                    </div>
                    {form.items.length > 1 && !item._saved ? (
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => hapusBarisProduk(item._uid)}
                        aria-label={`Hapus produk ${idx + 1}`}
                        className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-caption text-rose-400 hover:bg-rose-500/15 disabled:opacity-50"
                      >
                        <Trash2 size={13} strokeWidth={1.5} />
                        Hapus
                      </button>
                    ) : null}
                  </div>

                  {/* Baris atas: Produk Obat (ringkas), Jumlah Masuk, Tanggal Kedaluwarsa */}
                  <div
                    className="grid grid-cols-1 gap-3 sm:grid-cols-12"
                    data-guide-target={idx === 0 ? 'stok-masuk-produk-utama' : undefined}
                  >
                    <div className="sm:col-span-5">
                      <Field
                        label="Pilih Produk Obat"
                        required
                        hint={
                          item._ocr_hint
                            ? `Dari nota: "${item._ocr_hint}" belum cocok — silakan pilih manual.`
                            : undefined
                        }
                      >
                        <SearchableSelect
                          data-guide-target={idx === 0 ? 'stok-masuk-produk-select' : undefined}
                          value={item.id_produk}
                          disabled={terkunci}
                          onChange={(val) => {
                            const prod = products.find((p) => p.id_produk === val);
                            ubahItem(item._uid, {
                              id_produk: val,
                              _ocr_hint: '',
                              satuan_masuk: prod
                                ? prod.satuan_beli || prod.satuan || 'Box'
                                : item.satuan_masuk,
                              isi_per_kemasan: prod
                                ? String(Math.max(1, Number(prod.isi_per_kemasan || 1)))
                                : '1',
                            });
                          }}
                          options={opsiProduk}
                          placeholder="Pilih produk"
                          searchPlaceholder="Cari ID atau nama obat…"
                        />
                      </Field>
                    </div>
                    <div className="sm:col-span-3">
                      <Field
                        label="Jumlah Masuk"
                        required
                        htmlFor={`stok-masuk-qty-${item._uid}`}
                      >
                        <input
                          id={`stok-masuk-qty-${item._uid}`}
                          type="number"
                          min="1"
                          step="1"
                          disabled={terkunci}
                          value={item.jumlah_kemasan}
                          onChange={(e) => ubahItem(item._uid, { jumlah_kemasan: e.target.value })}
                          className="form-input disabled:cursor-not-allowed disabled:opacity-60"
                          placeholder="Contoh: 2"
                          required
                        />
                      </Field>
                    </div>
                    <div className="sm:col-span-4">
                      <Field
                        label="Tgl Kedaluwarsa"
                        htmlFor={`stok-masuk-exp-${item._uid}`}
                      >
                        <input
                          id={`stok-masuk-exp-${item._uid}`}
                          type="date"
                          disabled={terkunci}
                          value={item.tanggal_kedaluwarsa}
                          onChange={(e) =>
                            ubahItem(item._uid, { tanggal_kedaluwarsa: e.target.value })
                          }
                          className="form-input disabled:cursor-not-allowed disabled:opacity-60"
                        />
                      </Field>
                    </div>
                  </div>

                  {/* Baris bawah: Satuan dan Isi per Kemasan */}
                  <div
                    className="grid grid-cols-1 gap-3 sm:grid-cols-2"
                    data-guide-target={idx === 0 ? 'stok-masuk-satuan-kemasan' : undefined}
                  >
                    <Field
                      label="Satuan"
                      hint="Terkunci sesuai produk"
                      htmlFor={`stok-masuk-satuan-${item._uid}`}
                    >
                      <input
                        id={`stok-masuk-satuan-${item._uid}`}
                        type="text"
                        value={satuanAktif}
                        readOnly
                        placeholder="Pilih produk"
                        className="form-input cursor-default bg-white/[0.04] text-ink-secondary"
                      />
                    </Field>
                    <Field
                      label={`Isi per ${satuanAktif || 'Kemasan'}`}
                      hint={produkTerpilih ? `Satuan jual: ${satuanJual}` : 'Otomatis dari produk'}
                      htmlFor={`stok-masuk-isi-${item._uid}`}
                    >
                      <input
                        id={`stok-masuk-isi-${item._uid}`}
                        type="text"
                        value={item.isi_per_kemasan}
                        readOnly
                        placeholder="-"
                        className="form-input cursor-default bg-white/[0.04] text-ink-secondary"
                      />
                    </Field>
                  </div>

                  {/* Simulasi ringkas per produk */}
                  {produkTerpilih ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-white/[0.06] bg-white/[0.03] px-3 py-2 text-caption">
                      <span className="text-ink-muted">
                        Stok kini:{' '}
                        <strong className="text-ink-secondary">
                          {stokDasar} {satuanJual}
                        </strong>
                      </span>
                      {item._saved ? (
                        <span className="tabular-nums font-semibold text-emerald-300">
                          Berhasil ditambahkan (+{totalUnitMasuk} {satuanJual})
                        </span>
                      ) : totalUnitMasuk > 0 ? (
                        <span className="tabular-nums font-semibold text-emerald-300">
                          Setelah simpan: {simulasi} {satuanJual} (+{totalUnitMasuk})
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>

        {formError ? (
          <p role="alert" className="text-body text-rose-400">
            {formError}
          </p>
        ) : null}
      </form>
    </Modal>
  );
}