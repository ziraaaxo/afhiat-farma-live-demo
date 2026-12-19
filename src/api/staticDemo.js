/**
 * Adapter mode pratinjau statis (khusus build `VITE_STATIC_DEMO=true` untuk openbot.site).
 * Tidak dimuat pada build standar (`site/dist/`) yang terhubung ke Express.js + SQLite.
 * Menyimpan perubahan sementara di sessionStorage browser agar seluruh 9 halaman dapat
 * diuji interaktif (Login, CRUD Produk/Supplier, Stok Masuk/Keluar, Riwayat + CSV,
 * Rekomendasi Pengadaan AI, dan Chatbot Panduan Website).
 */

import seedData from './staticSeed.json';
import { ApiError } from './client.js';

const STATE_KEY = 'apotek-afhiat-static-demo-v2';

const DEMO_USERS = {
  'ADM-01': {
    id: 1,
    username: 'ADM-01',
    password: 'pengelola',
    nama_lengkap: 'apt. Siti Rahmawati',
    role: 'pemilik',
  },
  'STF-01': {
    id: 2,
    username: 'STF-01',
    password: 'staf',
    nama_lengkap: 'Rian Hidayat',
    role: 'pengelola',
  },
};

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function loadState() {
  try {
    const raw = window.sessionStorage.getItem(STATE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (err) {
    // abaikan jika storage dibatasi
  }
  return clone(seedData);
}

function saveState(state) {
  try {
    window.sessionStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch (err) {
    // abaikan jika storage dibatasi
  }
}

function toInt(value) {
  if (value === '' || value === null || value === undefined || typeof value === 'boolean') {
    return null;
  }
  const n = Number(value);
  return Number.isFinite(n) ? Math.trunc(n) : null;
}

function buildCombinedHistory(state) {
  const rows = [];
  for (const s of state.sales) {
    rows.push({
      jenis: 'penjualan',
      tanggal: s.tanggal,
      referensi: s.id_transaksi,
      id_produk: s.id_produk,
      nama_produk: s.nama_produk,
      perubahan_stok: -s.jumlah_terjual,
      satuan: (state.products.find((p) => p.id_produk === s.id_produk) || {}).satuan || 'Unit',
      keterangan: `Penjualan Rp ${s.total_penjualan}`,
      created_at: s.created_at || s.tanggal,
    });
  }
  for (const si of state.stock_in) {
    rows.push({
      jenis: 'stok_masuk',
      tanggal: si.tanggal_pencatatan,
      referensi: `IN-${si.id}`,
      id_produk: si.id_produk,
      nama_produk: si.nama_produk,
      perubahan_stok: si.jumlah_masuk,
      satuan: si.satuan,
      keterangan: `Dari ${si.nama_supplier}`,
      created_at: si.created_at || si.tanggal_pencatatan,
    });
  }
  for (const so of state.stock_out) {
    rows.push({
      jenis: 'stok_keluar',
      tanggal: so.tanggal_pencatatan,
      referensi: `OUT-${so.id}`,
      id_produk: so.id_produk,
      nama_produk: so.nama_produk,
      perubahan_stok: -so.jumlah_keluar,
      satuan: so.satuan,
      keterangan: `${so.alasan_keluar}: ${so.keterangan_keluar}`,
      created_at: so.created_at || so.tanggal_pencatatan,
    });
  }
  rows.sort((a, b) => String(b.tanggal).localeCompare(String(a.tanggal)));
  return rows;
}

function latestSupplierFor(state, idProduk) {
  const match = state.stock_in.find((si) => si.id_produk === idProduk);
  return match ? match.nama_supplier : null;
}

function computeProcurement(state) {
  const reviewPeriod = 7;
  const avgLt = state.suppliers.length
    ? Math.round(
        state.suppliers.reduce((a, s) => a + (s.lead_time_hari || 0), 0) / state.suppliers.length
      )
    : 2;
  const leadTime = avgLt || 2;
  const salesMap = new Map();
  for (const s of state.sales) {
    salesMap.set(s.id_produk, (salesMap.get(s.id_produk) || 0) + s.jumlah_terjual);
  }
  const now = new Date().toISOString().slice(0, 19);
  const recs = state.products.map((p) => {
    const sold = salesMap.get(p.id_produk) || 0;
    const daily = Math.max(sold, Math.max(0.5, 0.25 * p.stok_minimum));
    const sigma = daily * 0.5;
    const safetyStock = Math.max(
      Math.ceil(1.65 * sigma * Math.sqrt(leadTime)),
      Math.max(2, Math.ceil(0.5 * p.stok_minimum))
    );
    const rop = Math.ceil(daily * leadTime + safetyStock);
    const predNeed = Math.round(daily * (reviewPeriod + leadTime) * 100) / 100;
    const target = Math.max(p.stok_minimum + safetyStock, Math.ceil(predNeed + safetyStock));
    let statusPrioritas = 'aman';
    let rekomendasiBeli = 0;
    if (p.stok_saat_ini <= safetyStock || p.stok_saat_ini < p.stok_minimum) {
      statusPrioritas = 'kritis';
      rekomendasiBeli = Math.max(1, target - p.stok_saat_ini);
    } else if (p.stok_saat_ini <= rop) {
      statusPrioritas = 'perlu_pesan';
      rekomendasiBeli = Math.max(0, target - p.stok_saat_ini);
    }
    return {
      id_produk: p.id_produk,
      prediksi_kebutuhan: predNeed,
      safety_stock: safetyStock,
      lead_time_hari: leadTime,
      rekomendasi_beli: rekomendasiBeli,
      status_prioritas: statusPrioritas,
      metode_prediksi: 'CatBoost',
      generated_at: now,
    };
  });
  return recs;
}

function answerChatbotStatic(question, state = null) {
  const q = question.toLowerCase();
  const suggested = [
    'Bagaimana cara mencatat stok masuk menggunakan scan nota AI dan tambah produk?',
    'Bagaimana cara mencatat stok keluar dan memilih alasannya?',
    'Apa arti prioritas Tinggi, Sedang, dan Normal di menu Saran Order?',
  ];

  // 1. Out of scope (umum & medis)
  const outOfScopeKeywords = [
    'cuaca',
    'presiden',
    'resep dokter',
    'diagnosis',
    'saham',
    'bola',
    'politik',
    'dosis',
    'aturan minum',
    'efek samping',
    'hamil',
    'balita',
    'obat apa',
    'sakit',
    'demam',
  ];
  if (outOfScopeKeywords.some((k) => q.includes(k))) {
    return {
      status: 'ok',
      intent: 'out_of_scope',
      intent_confidence: 0.96,
      live_guide_available: false,
      reply:
        'Maaf, pertanyaan Anda berada di luar panduan penggunaan sistem stok dan pengadaan obat Apotek Afhiat Farma.\n' +
        'Silakan tanyakan seputar panduan fitur website, cara kerja prediksi AI, atau informasi data master obat/supplier.',
      source: 'out_of_scope_guardrail',
      actions: [],
      suggested_questions: suggested,
    };
  }

  // 2. Cara kerja AI (tanpa live guide spotlight)
  const aiExplainKeywords = [
    'cara kerja',
    'catboost',
    'model ai',
    'algoritma',
    'metode prediksi',
    'safety stock',
    'reorder point',
    'rop',
  ];
  if (aiExplainKeywords.some((k) => q.includes(k))) {
    return {
      status: 'ok',
      intent: 'cara_kerja_ai',
      intent_confidence: 0.92,
      live_guide_available: false,
      reply:
        'Perhitungan **Saran Order Obat** menggunakan model **CatBoost** untuk memprediksi kebutuhan 3 hari ke depan:\n' +
        '• **Safety stock**: stok pengaman untuk menghadapi lonjakan permintaan atau keterlambatan pengiriman.\n' +
        '• **Lead time**: rata-rata waktu kirim supplier resmi PBF.\n' +
        '• **Prioritas**: **Tinggi** bila stok di bawah minimum atau safety stock, **Sedang** bila menyentuh titik pesan ulang, dan **Normal** bila masih mencukupi.',
      source: 'knowledge_base_fallback',
      actions: [{ label: 'Buka Saran Order Obat', route: '/pengadaan' }],
      suggested_questions: suggested,
    };
  }

  // 3. Info data master (tanpa live guide spotlight)
  const prdMatch = q.match(/\b(prd\d{3})\b/i);
  if (prdMatch && state?.products) {
    const code = prdMatch[1].toUpperCase();
    const prod = state.products.find((p) => p.id_produk === code);
    if (prod) {
      return {
        status: 'ok',
        intent: 'info_data_master',
        intent_confidence: 0.94,
        live_guide_available: false,
        reply:
          `Data master **${prod.id_produk} — ${prod.nama_produk}**:\n` +
          `• Kategori: ${prod.kategori}\n` +
          `• Harga jual: Rp ${Number(prod.harga_jual || 0).toLocaleString('id-ID')} / ${prod.satuan}\n` +
          `• Konversi beli: 1 ${prod.satuan_beli || 'Box'} = ${prod.isi_per_kemasan || 1} ${prod.satuan}\n` +
          `• Stok saat ini: ${prod.stok_saat_ini} ${prod.satuan} (minimum: ${prod.stok_minimum} ${prod.satuan})`,
        source: 'knowledge_base_fallback',
        actions: [{ label: 'Buka Data Produk', route: '/produk' }],
        suggested_questions: suggested,
      };
    }
  }

  const isMasterSupplierInfo =
    q.includes('supplier') &&
    (q.includes('berapa') || q.includes('daftar') || q.includes('list') || q.includes('kontak') || q.includes('lead time') || q.includes('info'));
  if (isMasterSupplierInfo && state?.suppliers) {
    const total = state.suppliers.length;
    const avgLt = total
      ? (state.suppliers.reduce((acc, s) => acc + (s.lead_time_hari || 0), 0) / total).toFixed(1)
      : '0';
    const preview = state.suppliers
      .slice(0, 5)
      .map((s) => `• **${s.nama_supplier}** (lead time ${s.lead_time_hari} hari${s.kontak ? `, kontak: ${s.kontak}` : ''})`)
      .join('\n');
    return {
      status: 'ok',
      intent: 'info_data_master',
      intent_confidence: 0.9,
      live_guide_available: false,
      reply:
        `Tercatat **${total} supplier** pada mode pratinjau dengan rata-rata lead time **${avgLt} hari**.\n` +
        `${preview}${total > 5 ? `\n• …dan ${total - 5} supplier lainnya.` : ''}`,
      source: 'knowledge_base_fallback',
      actions: [{ label: 'Buka Data Supplier', route: '/supplier' }],
      suggested_questions: suggested,
    };
  }

  const isMasterProductInfo =
    q.includes('berapa produk') ||
    q.includes('jumlah produk') ||
    q.includes('total produk') ||
    q.includes('jumlah sku') ||
    q.includes('berapa kategori') ||
    q.includes('daftar kategori');
  if (isMasterProductInfo && state?.products) {
    const totalProduk = state.products.length;
    const kategoriSet = new Set(state.products.map((p) => p.kategori));
    const lowCount = state.products.filter((p) => p.stok_saat_ini < p.stok_minimum).length;
    return {
      status: 'ok',
      intent: 'info_data_master',
      intent_confidence: 0.9,
      live_guide_available: false,
      reply:
        `Data master pratinjau memuat **${totalProduk} SKU produk** dalam **${kategoriSet.size} kategori**, dengan **${lowCount} produk** di bawah stok minimum.`,
      source: 'knowledge_base_fallback',
      actions: [{ label: 'Buka Data Produk', route: '/produk' }],
      suggested_questions: suggested,
    };
  }

  // 4. Panduan fitur dengan live guide spotlight
  if (
    q.includes('stok masuk') ||
    q.includes('scan nota') ||
    (q.includes('supplier') &&
      (q.includes('catat') || q.includes('input') || q.includes('cara') || q.includes('masuk') || q.includes('terima')))
  ) {
    return {
      status: 'ok',
      intent: 'panduan_fitur',
      intent_confidence: 0.95,
      live_guide_available: true,
      reply:
        'Cara mencatat **Stok Masuk**:\n' +
        '1. Buka menu Stok Masuk lalu klik **Catat Stok Masuk**.\n' +
        '2. Opsional: pakai **Scan Nota / Struk Supplier (AI)** untuk membaca otomatis supplier dan beberapa produk.\n' +
        '3. Pilih Supplier & Tanggal Masuk, lengkapi Produk, Jumlah (> 0), dan Kedaluwarsa, periksa konversi kemasan, lalu Simpan.',
      source: 'knowledge_base_fallback',
      actions: [{ label: 'Buka Stok Masuk', route: '/stok-masuk' }],
      suggested_questions: suggested,
      guide_steps: [
        {
          route: '/stok-masuk?panduan=buka',
          target: 'stok-masuk-scan-nota',
          title: 'Scan Nota / Struk Supplier (AI)',
          tip: 'Opsional: unggah atau ambil foto nota untuk membaca otomatis supplier dan beberapa produk sekaligus.',
        },
        {
          route: '/stok-masuk?panduan=buka',
          target: 'stok-masuk-info-supplier',
          title: 'Pilih Supplier & Tanggal Masuk',
          tip: 'Pilih Supplier / Pemasok melalui pencarian lalu periksa Tanggal Pencatatan / Masuk.',
        },
        {
          route: '/stok-masuk?panduan=buka',
          target: 'stok-masuk-produk-utama',
          title: 'Pilih Produk, Jumlah & Kedaluwarsa',
          tip: 'Cari obat, isi jumlah kemasan masuk (> 0), dan lengkapi tanggal kedaluwarsa bila ada.',
        },
        {
          route: '/stok-masuk?panduan=buka',
          target: 'stok-masuk-satuan-kemasan',
          title: 'Periksa Satuan & Isi per Kemasan',
          tip: 'Satuan beli dan konversi isi per kemasan terisi otomatis dari katalog Data Produk.',
        },
        {
          route: '/stok-masuk?panduan=buka',
          target: 'stok-masuk-simpan',
          title: 'Simpan Stok Masuk',
          tip: 'Klik Simpan Stok Masuk (atau Simpan N Produk Masuk) untuk menambah stok otomatis.',
        },
      ],
    };
  }

  if (
    q.includes('stok keluar') ||
    q.includes('rusak') ||
    q.includes('kedaluwarsa') ||
    q.includes('kadaluarsa') ||
    q.includes('expired')
  ) {
    const alasanCandidates = [
      { key: 'rusak', value: 'rusak', label: 'Rusak' },
      { key: 'kedaluwarsa', value: 'kedaluwarsa', label: 'Kedaluwarsa' },
      { key: 'kadaluarsa', value: 'kedaluwarsa', label: 'Kedaluwarsa' },
      { key: 'expired', value: 'kedaluwarsa', label: 'Kedaluwarsa' },
      { key: 'penyesuaian', value: 'penyesuaian', label: 'Penyesuaian' },
      { key: 'penjualan', value: 'penjualan', label: 'Penjualan' },
    ];
    const matchedAlasan = alasanCandidates.find((item) => q.includes(item.key)) || null;
    return {
      status: 'ok',
      intent: 'panduan_fitur',
      intent_confidence: 0.95,
      live_guide_available: true,
      reply:
        'Cara mencatat **Stok Keluar**:\n' +
        '1. Buka menu Stok Keluar lalu klik **Catat Stok Keluar**.\n' +
        '2. Pilih Produk dan Alasan Keluar (Penjualan, Kedaluwarsa, Rusak, atau Penyesuaian).\n' +
        '3. Isi Jumlah (> 0 dan tidak melebihi stok tersedia). Keterangan bersifat **opsional** untuk Penjualan dan **wajib** untuk alasan lainnya, lalu Simpan.',
      source: 'knowledge_base_fallback',
      actions: [{ label: 'Buka Stok Keluar', route: '/stok-keluar' }],
      suggested_questions: suggested,
      guide_steps: [
        {
          route: '/stok-keluar?panduan=buka',
          target: 'stok-keluar-produk',
          title: 'Pilih Produk yang Keluar',
          tip: 'Cari dan pilih produk obat yang akan dikeluarkan. Stok tersedia tampil otomatis di bawah kolom.',
        },
        {
          route: '/stok-keluar?panduan=buka',
          target: 'stok-keluar-alasan',
          title: matchedAlasan ? `Alasan "${matchedAlasan.label}" Sudah Dipilih` : 'Pilih Alasan Keluar',
          tip: matchedAlasan
            ? `Alasan "${matchedAlasan.label}" disiapkan otomatis. Anda tetap bisa menggantinya bila perlu.`
            : 'Pilih Penjualan, Kedaluwarsa, Rusak, atau Penyesuaian.',
          ...(matchedAlasan ? { preset: { alasan: matchedAlasan.value } } : {}),
        },
        {
          route: '/stok-keluar?panduan=buka',
          target: 'stok-keluar-jumlah',
          title: 'Isi Jumlah Keluar',
          tip: 'Masukkan jumlah keluar (lebih dari 0 dan tidak melebihi stok tersedia).',
        },
        {
          route: '/stok-keluar?panduan=buka',
          target: 'stok-keluar-keterangan',
          title: 'Isi Keterangan Keluar',
          tip: 'Opsional untuk alasan Penjualan; wajib diisi untuk Kedaluwarsa, Rusak, atau Penyesuaian.',
        },
        {
          route: '/stok-keluar?panduan=buka',
          target: 'stok-keluar-simpan',
          title: 'Simpan Stok Keluar',
          tip: 'Klik Simpan Stok Keluar untuk mencatat dan mengurangi stok secara otomatis.',
        },
      ],
    };
  }

  if (
    q.includes('tinggi') ||
    q.includes('sedang') ||
    q.includes('normal') ||
    q.includes('kritis') ||
    q.includes('perlu pesan') ||
    q.includes('pengadaan') ||
    q.includes('saran') ||
    q.includes('order')
  ) {
    return {
      status: 'ok',
      intent: 'panduan_fitur',
      intent_confidence: 0.94,
      live_guide_available: true,
      reply:
        'Arti prioritas di menu **Saran Order Obat**:\n' +
        '1. **Tinggi** (garis merah): stok di bawah batas minimum atau menyentuh safety stock — segera pesan.\n' +
        '2. **Sedang** (garis amber): stok menyentuh titik pesan ulang (Reorder Point).\n' +
        '3. **Normal**: stok masih mencukupi untuk kebutuhan 3 hari ke depan.',
      source: 'knowledge_base_fallback',
      actions: [{ label: 'Buka Saran Order Obat', route: '/pengadaan' }],
      suggested_questions: suggested,
      guide_steps: [
        {
          route: '/pengadaan',
          target: 'pengadaan-refresh',
          title: 'Perbarui Prediksi AI',
          tip: 'Klik untuk menghitung ulang prediksi kebutuhan 3 hari menggunakan model CatBoost.',
        },
        {
          route: '/pengadaan',
          target: 'pengadaan-tabel',
          title: 'Cek Daftar Prioritas',
          tip: 'Produk prioritas Tinggi (garis merah) tampil di urutan atas, diikuti Sedang (amber) dan Normal.',
        },
      ],
    };
  }

  if (q.includes('garis merah') || q.includes('menipis') || q.includes('dasbor') || q.includes('dashboard')) {
    return {
      status: 'ok',
      intent: 'panduan_fitur',
      intent_confidence: 0.92,
      live_guide_available: true,
      reply:
        'Garis merah di sisi kiri kartu menandakan stok produk berada di bawah batas minimum (status Kritis).\n' +
        'Seluruh daftarnya tersedia di kartu **Peringatan Stok Menipis** pada Dasbor Utama.',
      source: 'knowledge_base_fallback',
      actions: [{ label: 'Buka Dasbor Utama', route: '/dasbor' }],
      suggested_questions: suggested,
      guide_steps: [
        {
          route: '/dasbor',
          target: 'dasbor-stok-menipis',
          title: 'Peringatan Stok Menipis',
          tip: 'Daftar obat di bawah batas minimum ditampilkan di kartu ini lengkap dengan indikator statusnya.',
        },
      ],
    };
  }

  if (
    q.includes('tambah produk') ||
    q.includes('cari produk') ||
    q.includes('edit produk') ||
    q.includes('hapus produk') ||
    q.includes('data produk') ||
    q.includes('katalog')
  ) {
    return {
      status: 'ok',
      intent: 'panduan_fitur',
      intent_confidence: 0.9,
      live_guide_available: true,
      reply:
        'Di menu **Data Produk**, Anda bisa mencari kode `PRDxxx` atau nama obat, menambah produk baru, serta mengubah atau menghapus data yang belum memiliki riwayat transaksi.',
      source: 'knowledge_base_fallback',
      actions: [{ label: 'Buka Data Produk', route: '/produk' }],
      suggested_questions: suggested,
      guide_steps: [
        {
          route: '/produk',
          target: 'produk-cari',
          title: 'Cari Produk Obat',
          tip: 'Ketik kode PRD atau nama obat untuk memfilter katalog dengan cepat.',
        },
        {
          route: '/produk',
          target: 'produk-tambah',
          title: 'Tambah Produk Baru',
          tip: 'Klik Tambah Produk untuk mendaftarkan obat beserta satuan jual, satuan beli, dan isi per kemasan.',
        },
      ],
    };
  }

  if (q.includes('riwayat') || q.includes('csv') || q.includes('export') || q.includes('unduh') || q.includes('trx')) {
    return {
      status: 'ok',
      intent: 'panduan_fitur',
      intent_confidence: 0.9,
      live_guide_available: true,
      reply:
        'Menu **Riwayat Stok** menggabungkan log penjualan `TRX`, stok masuk, dan stok keluar. Anda dapat memfilter jenis transaksi lalu mengunduh laporan sebagai CSV.',
      source: 'knowledge_base_fallback',
      actions: [{ label: 'Buka Riwayat Stok', route: '/riwayat' }],
      suggested_questions: suggested,
      guide_steps: [
        {
          route: '/riwayat',
          target: 'riwayat-tabel',
          title: 'Tabel Riwayat Stok',
          tip: 'Seluruh mutasi stok masuk, keluar, dan penjualan ditampilkan di tabel ini.',
        },
      ],
    };
  }

  if (
    q.includes('tambah supplier') ||
    q.includes('edit supplier') ||
    q.includes('hapus supplier') ||
    q.includes('data supplier') ||
    q.includes('menu supplier')
  ) {
    return {
      status: 'ok',
      intent: 'panduan_fitur',
      intent_confidence: 0.9,
      live_guide_available: true,
      reply:
        'Menu **Data Supplier** menyimpan master PBF beserta kontak, alamat, dan lead time pengiriman yang dipakai pada perhitungan Saran Order Obat.',
      source: 'knowledge_base_fallback',
      actions: [{ label: 'Buka Data Supplier', route: '/supplier' }],
      suggested_questions: suggested,
      guide_steps: [
        {
          route: '/supplier',
          target: 'supplier-tabel',
          title: 'Daftar Data Supplier',
          tip: 'Kelola daftar PBF, kontak PIC, alamat, dan lead time pengiriman di tabel ini.',
        },
      ],
    };
  }

  return {
    status: 'ok',
    intent: 'panduan_fitur',
    intent_confidence: 0.55,
    live_guide_available: false,
    reply:
      'Saya siap membantu Anda menggunakan sistem Apotek Afhiat Farma:\n' +
      '1. **Dasbor Utama** & Peringatan Stok Menipis\n' +
      '2. **Data Produk** (PRD001–PRD658), **Stok Masuk**, & **Stok Keluar**\n' +
      '3. **Saran Order Obat** (CatBoost) & **Data Supplier**',
    source: 'knowledge_base_fallback',
    actions: [{ label: 'Buka Panduan Penggunaan', route: '/panduan' }],
    suggested_questions: suggested,
  };
}

export function exportStaticCsv() {
  const state = loadState();
  const rows = buildCombinedHistory(state);
  const header = ['Tanggal', 'Jenis', 'Referensi', 'IDProduk', 'NamaProduk', 'PerubahanStok', 'Satuan', 'Keterangan'];
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [header.join(',')];
  for (const r of rows) {
    lines.push([r.tanggal, r.jenis, r.referensi, r.id_produk, r.nama_produk, r.perubahan_stok, r.satuan, r.keterangan].map(esc).join(','));
  }
  return lines.join('\n');
}

export async function handleStaticRequest(path, { method = 'GET', body = {}, params = {}, token = null } = {}) {
  const state = loadState();
  const cleanPath = path.split('?')[0];

  if (cleanPath === '/auth/login' && method === 'POST') {
    const username = String(body?.username || '').trim().toUpperCase();
    const password = String(body?.password || '');
    if (!username || !password) {
      throw new ApiError('Username dan password wajib diisi.', 400);
    }
    const found = DEMO_USERS[username];
    if (!found || found.password !== password) {
      throw new ApiError('Username atau password tidak sesuai.', 401);
    }
    return {
      token: `static-demo-${found.username}`,
      user: {
        id: found.id,
        username: found.username,
        nama_lengkap: found.nama_lengkap,
        role: found.role,
      },
    };
  }

  if (cleanPath === '/auth/me' && method === 'GET') {
    const code = String(token || '').replace('static-demo-', '');
    const found = DEMO_USERS[code] || DEMO_USERS['ADM-01'];
    return {
      user: {
        id: found.id,
        username: found.username,
        nama_lengkap: found.nama_lengkap,
        role: found.role,
      },
    };
  }

  if (cleanPath === '/auth/logout' && method === 'POST') {
    return { status: 'ok' };
  }

  if (cleanPath === '/dashboard' && method === 'GET') {
    const lowStock = state.products
      .filter((p) => p.stok_saat_ini < p.stok_minimum)
      .sort((a, b) => b.stok_minimum - b.stok_saat_ini - (a.stok_minimum - a.stok_saat_ini))
      .map((p) => {
        const isKritis = p.stok_saat_ini <= Math.max(1, Math.floor(p.stok_minimum * 0.25));
        const persentase = Math.min(100, Math.round((p.stok_saat_ini / Math.max(1, p.stok_minimum)) * 100));
        return {
          ...p,
          selisih: p.stok_minimum - p.stok_saat_ini,
          persentase,
          label: isKritis ? 'kritis' : 'menipis',
          warna: isKritis ? '#E11D48' : '#D97706',
        };
      });

    const computeStaticTrend = (days = 7) => {
      const safeDays = Math.max(1, Math.min(90, parseInt(days, 10) || 7));
      const sortedSales = [...state.sales].sort((a, b) => a.tanggal.localeCompare(b.tanggal));
      const maxDateStr = sortedSales.length ? sortedSales[sortedSales.length - 1].tanggal : '2026-11-10';

      const addDaysUtc = (dateStr, numDays) => {
        const [y, m, d] = dateStr.split('-').map(Number);
        const dt = new Date(Date.UTC(y, m - 1, d + numDays));
        return dt.toISOString().slice(0, 10);
      };

      const formatBulan = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
      const data = [];

      for (let i = safeDays - 1; i >= 0; i--) {
        const dateStr = addDaysUtc(maxDateStr, -i);
        const parts = dateStr.split('-');
        const day = parts[2];
        const monthIdx = parseInt(parts[1], 10) - 1;
        const labelTanggal = `${day} ${formatBulan[monthIdx] || parts[1]}`;

        const daySales = state.sales.filter((s) => s.tanggal === dateStr);
        const totalNominal = daySales.reduce((acc, s) => acc + (s.total_penjualan || 0), 0);
        const totalUnit = daySales.reduce((acc, s) => acc + (s.jumlah_terjual || 0), 0);
        const trxSet = new Set(daySales.map((s) => s.id_transaksi));

        data.push({
          tanggal: dateStr,
          label_tanggal: labelTanggal,
          total_nominal: totalNominal,
          total_unit: totalUnit,
          jumlah_transaksi: trxSet.size,
        });
      }

      const totalNominal = data.reduce((acc, cur) => acc + cur.total_nominal, 0);
      const totalUnit = data.reduce((acc, cur) => acc + cur.total_unit, 0);
      const totalTrx = data.reduce((acc, cur) => acc + cur.jumlah_transaksi, 0);
      const rataRataHarian = data.length ? Math.round(totalNominal / data.length) : 0;

      // Periode sebelumnya untuk menghitung persentase pertumbuhan
      let prevTotal = 0;
      for (let i = safeDays * 2 - 1; i >= safeDays; i--) {
        const dateStr = addDaysUtc(maxDateStr, -i);
        const daySales = state.sales.filter((s) => s.tanggal === dateStr);
        prevTotal += daySales.reduce((acc, s) => acc + (s.total_penjualan || 0), 0);
      }

      const persentasePerubahan = prevTotal > 0
        ? Math.round(((totalNominal - prevTotal) / prevTotal) * 100)
        : 0;

      return {
        days: safeDays,
        tanggal_awal: data[0] ? data[0].tanggal : null,
        tanggal_akhir: data[data.length - 1] ? data[data.length - 1].tanggal : null,
        total_nominal: totalNominal,
        total_unit: totalUnit,
        jumlah_transaksi: totalTrx,
        rata_rata_harian: rataRataHarian,
        persentase_perubahan: persentasePerubahan,
        data,
      };
    };

    const trend7 = computeStaticTrend(7);
    const trend30 = computeStaticTrend(30);
    const queryDays = parseInt(params.days, 10);
    const activeTrend = queryDays === 30 ? trend30 : trend7;

    const catMap = new Map();
    const prodMap = new Map();
    const trxSet = new Set();
    let totalUnit = 0;
    let totalNominal = 0;
    for (const s of state.sales) {
      trxSet.add(s.id_transaksi);
      totalUnit += s.jumlah_terjual;
      totalNominal += s.total_penjualan;
      const p = state.products.find((item) => item.id_produk === s.id_produk);
      const kat = p ? p.kategori : 'Lainnya';
      const curCat = catMap.get(kat) || { kategori: kat, total_unit: 0, total_nominal: 0 };
      curCat.total_unit += s.jumlah_terjual;
      curCat.total_nominal += s.total_penjualan;
      catMap.set(kat, curCat);

      const curProd = prodMap.get(s.id_produk) || {
        id_produk: s.id_produk,
        nama_produk: s.nama_produk,
        satuan: (p && p.satuan) || s.satuan || 'Unit',
        total_unit: 0,
        total_nominal: 0,
      };
      curProd.total_unit += s.jumlah_terjual;
      curProd.total_nominal += s.total_penjualan;
      prodMap.set(s.id_produk, curProd);
    }

    const distribusi = Array.from(catMap.values())
      .sort((a, b) => b.total_unit - a.total_unit)
      .map((c) => ({ ...c, persentase: totalUnit ? Math.round((c.total_unit / totalUnit) * 100) : 0 }));
    const sortedProds = Array.from(prodMap.values()).sort((a, b) => b.total_nominal - a.total_nominal);
    const topProduk = Array.from(prodMap.values())
      .sort((a, b) => b.total_unit - a.total_unit || b.total_nominal - a.total_nominal)
      .slice(0, 3);

    const priorityRank = { kritis: 0, perlu_pesan: 1, aman: 2 };
    const joinedRecs = state.procurement
      .filter((r) => r.rekomendasi_beli > 0)
      .map((r) => {
        const p = state.products.find((item) => item.id_produk === r.id_produk) || {};
        return {
          ...r,
          nama_produk: p.nama_produk || r.id_produk,
          satuan: p.satuan || 'Unit',
          stok_saat_ini: p.stok_saat_ini ?? 0,
          nama_supplier: latestSupplierFor(state, r.id_produk),
        };
      })
      .sort(
        (a, b) =>
          (priorityRank[a.status_prioritas] ?? 2) - (priorityRank[b.status_prioritas] ?? 2) ||
          b.rekomendasi_beli - a.rekomendasi_beli
      );

    return {
      kpi: {
        total_produk: state.products.length,
        total_kategori: new Set(state.products.map((p) => p.kategori)).size,
        total_supplier: state.suppliers.length,
        stok_menipis: lowStock.length,
        penjualan_total_unit: totalUnit,
        penjualan_total_nominal: totalNominal,
        jumlah_transaksi: trxSet.size,
        periode: state.sales[0] ? state.sales[0].tanggal.slice(0, 7) : '2026-11',
        total_prioritas_pengadaan: joinedRecs.length,
        sparkline: trend7.data.map((h) => h.total_nominal),
      },
      sales_trend: activeTrend,
      sales_trend_7d: trend7,
      sales_trend_30d: trend30,
      low_stock: lowStock,
      insight_penjualan: {
        distribusi_kategori: distribusi,
        top_produk: topProduk,
        produk_tertinggi: sortedProds[0] || null,
        produk_terendah: sortedProds[sortedProds.length - 1] || null,
      },
      rekomendasi_ai: joinedRecs.slice(0, 5),
    };
  }

  if (cleanPath === '/products' && method === 'GET') {
    const q = String(params.q || '').trim().toLowerCase();
    const kategori = String(params.kategori || '').trim();
    const page = Math.max(1, toInt(params.page) || 1);
    const limit = Math.min(1000, Math.max(1, toInt(params.limit) || 10));

    const katCounts = new Map();
    for (const p of state.products) {
      katCounts.set(p.kategori, (katCounts.get(p.kategori) || 0) + 1);
    }
    const kategoriList = Array.from(katCounts.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([k, n]) => ({ kategori: k, n }));

    const filtered = state.products.filter((p) => {
      if (kategori && p.kategori !== kategori) return false;
      if (q) {
        return (
          p.id_produk.toLowerCase().includes(q) ||
          p.nama_produk.toLowerCase().includes(q) ||
          p.kategori.toLowerCase().includes(q)
        );
      }
      return true;
    });
    const total = filtered.length;
    const rows = filtered.slice((page - 1) * limit, page * limit).map((p) => ({
      ...p,
      is_low_stock: p.stok_saat_ini < p.stok_minimum ? 1 : 0,
    }));
    return {
      data: rows,
      meta: { total, page, limit, total_pages: Math.max(1, Math.ceil(total / limit)) },
      kategori: kategoriList,
    };
  }

  if (cleanPath === '/products' && method === 'POST') {
    const id = String(body.id_produk || '').trim().toUpperCase();
    const nama = String(body.nama_produk || '').trim();
    const kategori = String(body.kategori || '').trim();
    const satuan = String(body.satuan || '').trim();
    const satuanBeli = body.satuan_beli !== undefined ? String(body.satuan_beli || '').trim() : 'Box';
    const isiKemasan = body.isi_per_kemasan !== undefined ? toInt(body.isi_per_kemasan) : 1;
    const harga = toInt(body.harga_jual);
    const min = toInt(body.stok_minimum);
    const stok = Math.max(0, toInt(body.stok_saat_ini) || 0);
    if (!nama || !kategori || !satuan || !satuanBeli || isiKemasan === null || isiKemasan <= 0 || harga === null || harga < 0 || min === null || min < 0) {
      throw new ApiError('Kolom wajib produk harus diisi dengan benar.', 400);
    }
    if (!/^PRD\d{3}$/.test(id)) {
      throw new ApiError('ID produk harus berformat PRD000 (contoh PRD659).', 400);
    }
    if (state.products.some((p) => p.id_produk === id)) {
      throw new ApiError(`ID produk ${id} sudah dipakai.`, 409);
    }
    const item = {
      id_produk: id,
      nama_produk: nama,
      kategori,
      satuan,
      satuan_beli: satuanBeli,
      isi_per_kemasan: isiKemasan,
      harga_jual: harga,
      stok_saat_ini: stok,
      stok_minimum: min,
      updated_at: new Date().toISOString(),
    };
    state.products.push(item);
    state.products.sort((a, b) => a.id_produk.localeCompare(b.id_produk));
    saveState(state);
    return { message: 'Produk berhasil ditambahkan.', data: item };
  }

  if (cleanPath.startsWith('/products/') && method === 'PUT') {
    const id = decodeURIComponent(cleanPath.slice('/products/'.length));
    const idx = state.products.findIndex((p) => p.id_produk === id);
    if (idx < 0) throw new ApiError('Produk tidak ditemukan.', 404);
    const cur = state.products[idx];
    const updated = {
      ...cur,
      nama_produk: body.nama_produk !== undefined ? String(body.nama_produk).trim() : cur.nama_produk,
      kategori: body.kategori !== undefined ? String(body.kategori).trim() : cur.kategori,
      satuan: body.satuan !== undefined ? String(body.satuan).trim() : cur.satuan,
      satuan_beli: body.satuan_beli !== undefined ? String(body.satuan_beli).trim() : cur.satuan_beli || 'Box',
      isi_per_kemasan: body.isi_per_kemasan !== undefined ? toInt(body.isi_per_kemasan) ?? cur.isi_per_kemasan : cur.isi_per_kemasan || 1,
      harga_jual: body.harga_jual !== undefined ? toInt(body.harga_jual) ?? cur.harga_jual : cur.harga_jual,
      stok_minimum: body.stok_minimum !== undefined ? toInt(body.stok_minimum) ?? cur.stok_minimum : cur.stok_minimum,
      updated_at: new Date().toISOString(),
    };
    state.products[idx] = updated;
    saveState(state);
    return { message: 'Produk berhasil diperbarui.', data: updated };
  }

  if (cleanPath.startsWith('/products/') && method === 'DELETE') {
    const id = decodeURIComponent(cleanPath.slice('/products/'.length));
    const used =
      state.sales.some((s) => s.id_produk === id) ||
      state.stock_in.some((s) => s.id_produk === id) ||
      state.stock_out.some((s) => s.id_produk === id);
    if (used) {
      throw new ApiError('Produk sudah memiliki riwayat transaksi sehingga tidak dapat dihapus.', 409);
    }
    const next = state.products.filter((p) => p.id_produk !== id);
    if (next.length === state.products.length) throw new ApiError('Produk tidak ditemukan.', 404);
    state.products = next;
    saveState(state);
    return { message: 'Produk berhasil dihapus.' };
  }

  if (cleanPath === '/suppliers' && method === 'GET') {
    const rows = state.suppliers.map((s) => ({
      ...s,
      jumlah_pengiriman: state.stock_in.filter((si) => si.nama_supplier === s.nama_supplier).length,
    }));
    const avg = rows.length
      ? Number((rows.reduce((a, r) => a + (r.lead_time_hari || 0), 0) / rows.length).toFixed(1))
      : 0;
    return {
      data: rows,
      meta: { total: rows.length, rata_rata_lead_time: avg, total_pengiriman: state.stock_in.length },
    };
  }

  if (cleanPath === '/suppliers' && method === 'POST') {
    const nama = String(body.nama_supplier || '').trim();
    if (!nama) throw new ApiError('Nama supplier wajib diisi.', 400);
    if (state.suppliers.some((s) => s.nama_supplier.toLowerCase() === nama.toLowerCase())) {
      throw new ApiError('Nama supplier sudah terdaftar.', 409);
    }
    const nextId = state.suppliers.reduce((m, s) => Math.max(m, s.id), 0) + 1;
    const item = {
      id: nextId,
      nama_supplier: nama,
      kontak: String(body.kontak || '').trim(),
      alamat: String(body.alamat || '').trim(),
      lead_time_hari: Math.max(0, toInt(body.lead_time_hari) || 3),
    };
    state.suppliers.push(item);
    saveState(state);
    return { message: 'Supplier berhasil ditambahkan.', data: item };
  }

  if (cleanPath.startsWith('/suppliers/') && method === 'PUT') {
    const id = Number(cleanPath.slice('/suppliers/'.length));
    const idx = state.suppliers.findIndex((s) => s.id === id);
    if (idx < 0) throw new ApiError('Supplier tidak ditemukan.', 404);
    state.suppliers[idx] = {
      ...state.suppliers[idx],
      nama_supplier: String(body.nama_supplier || state.suppliers[idx].nama_supplier).trim(),
      kontak: String(body.kontak ?? state.suppliers[idx].kontak).trim(),
      alamat: String(body.alamat ?? state.suppliers[idx].alamat).trim(),
      lead_time_hari: Math.max(0, toInt(body.lead_time_hari) ?? state.suppliers[idx].lead_time_hari),
    };
    saveState(state);
    return { message: 'Supplier berhasil diperbarui.', data: state.suppliers[idx] };
  }

  if (cleanPath.startsWith('/suppliers/') && method === 'DELETE') {
    const id = Number(cleanPath.slice('/suppliers/'.length));
    const sup = state.suppliers.find((s) => s.id === id);
    if (!sup) throw new ApiError('Supplier tidak ditemukan.', 404);
    if (state.stock_in.some((si) => si.nama_supplier === sup.nama_supplier)) {
      throw new ApiError('Supplier sudah dipakai di riwayat stok masuk sehingga tidak dapat dihapus.', 409);
    }
    state.suppliers = state.suppliers.filter((s) => s.id !== id);
    saveState(state);
    return { message: 'Supplier berhasil dihapus.' };
  }

  if (cleanPath === '/stock/masuk' && method === 'GET') {
    const limit = Math.min(200, Math.max(1, toInt(params.limit) || 20));
    const startDate = String(params.start_date || '').trim();
    const endDate = String(params.end_date || '').trim();
    const rows = state.stock_in
      .filter((si) => {
        if (startDate && si.tanggal_pencatatan < startDate) return false;
        if (endDate && si.tanggal_pencatatan > endDate) return false;
        return true;
      })
      .slice(0, limit)
      .map((si) => {
        const p = state.products.find((item) => item.id_produk === si.id_produk);
        return { ...si, stok_sekarang: p ? p.stok_saat_ini : 0 };
      });
    return { data: rows };
  }

  if (cleanPath === '/stock/masuk' && method === 'POST') {
    const qty = toInt(body.jumlah_masuk);
    const idProduk = String(body.id_produk || '').trim().toUpperCase();
    const namaSupplier = String(body.nama_supplier || '').trim();
    const tanggal = String(body.tanggal_pencatatan || '').trim();
    if (!idProduk) throw new ApiError('Produk wajib dipilih.', 400);
    if (!namaSupplier) throw new ApiError('Supplier wajib dipilih.', 400);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) throw new ApiError('Tanggal pencatatan wajib diisi.', 400);
    if (qty === null || qty <= 0) throw new ApiError('Jumlah stok masuk harus lebih dari 0.', 400);
    const prod = state.products.find((p) => p.id_produk === idProduk);
    if (!prod) throw new ApiError('Produk tidak ditemukan.', 404);
    prod.stok_saat_ini += qty;
    const nextId = state.stock_in.reduce((m, s) => Math.max(m, s.id), 0) + 1;
    const rec = {
      id: nextId,
      tanggal_pencatatan: tanggal,
      supplier_id: body.supplier_id || null,
      nama_supplier: namaSupplier,
      id_produk: prod.id_produk,
      nama_produk: prod.nama_produk,
      jumlah_masuk: qty,
      satuan: body.satuan || prod.satuan,
      tanggal_kedaluwarsa: body.tanggal_kedaluwarsa || null,
      foto_bukti: body.foto_bukti || null,
      created_at: new Date().toISOString(),
    };
    state.stock_in.unshift(rec);
    saveState(state);
    return { message: 'Stok masuk berhasil dicatat.', data: rec };
  }

  if (cleanPath === '/stock/scan-nota' && method === 'POST') {
    const filename = String(body?.filename || '').trim();
    const hintText = String(body?.hint_text || '').trim();
    const rawQuery = `${filename} ${hintText}`.toLowerCase();
    if (!filename && !body?.image_data) {
      throw new ApiError('Pilih atau ambil foto nota terlebih dahulu.', 400);
    }
    const matchedProd =
      state.products.find(
        (p) =>
          rawQuery.includes(p.id_produk.toLowerCase()) ||
          rawQuery.includes(p.nama_produk.toLowerCase().split(' ')[0])
      ) ||
      state.products.find((p) => p.id_produk === 'PRD047') ||
      state.products.find((p) => p.stok_saat_ini < p.stok_minimum) ||
      state.products[0];
    const latestSup = matchedProd ? latestSupplierFor(state, matchedProd.id_produk) : null;
    const matchedSupplier =
      state.suppliers.find((s) => rawQuery.includes(s.nama_supplier.toLowerCase().replace(/^pt\.\s*/i, ''))) ||
      (latestSup && state.suppliers.find((s) => s.nama_supplier === latestSup)) ||
      state.suppliers.find((s) => s.nama_supplier === 'PT. Marga') ||
      state.suppliers[0];
    const today = new Date().toISOString().slice(0, 10);
    const expDate = new Date(Date.now() + 630 * 86400000).toISOString().slice(0, 10);
    const detectedItem = {
      id_produk: matchedProd ? matchedProd.id_produk : '',
      nama_produk: matchedProd ? matchedProd.nama_produk : '',
      supplier_id: matchedSupplier ? matchedSupplier.id : '',
      nama_supplier: matchedSupplier ? matchedSupplier.nama_supplier : '',
      jumlah_kemasan: matchedProd && (matchedProd.isi_per_kemasan || 1) > 1 ? 2 : 6,
      satuan_beli: matchedProd ? matchedProd.satuan_beli || 'Box' : 'Box',
      isi_per_kemasan: matchedProd ? matchedProd.isi_per_kemasan || 1 : 1,
      satuan: matchedProd ? matchedProd.satuan : 'Unit',
      tanggal_pencatatan: today,
      tanggal_kedaluwarsa: expDate,
    };
    return {
      status: 'ok',
      source: 'ai_receipt_scanner',
      message: 'Terbaca AI: 1 item dari nota — silakan periksa sebelum simpan',
      detected: detectedItem,
      items: [detectedItem],
    };
  }

  if (cleanPath === '/stock/keluar' && method === 'GET') {
    const limit = Math.min(200, Math.max(1, toInt(params.limit) || 20));
    const startDate = String(params.start_date || '').trim();
    const endDate = String(params.end_date || '').trim();
    const rows = state.stock_out
      .filter((so) => {
        if (startDate && so.tanggal_pencatatan < startDate) return false;
        if (endDate && so.tanggal_pencatatan > endDate) return false;
        return true;
      })
      .slice(0, limit)
      .map((so) => {
        const p = state.products.find((item) => item.id_produk === so.id_produk);
        return { ...so, stok_sekarang: p ? p.stok_saat_ini : 0 };
      });
    return { data: rows };
  }

  if (cleanPath === '/stock/keluar' && method === 'POST') {
    const qty = toInt(body.jumlah_keluar);
    const idProduk = String(body.id_produk || '').trim().toUpperCase();
    const tanggal = String(body.tanggal_pencatatan || '').trim();
    const alasan = String(body.alasan_keluar || '').trim().toLowerCase();
    const keteranganRaw = String(body.keterangan_keluar || '').trim();
    const keterangan = keteranganRaw || (alasan === 'penjualan' ? 'Penjualan langsung apotek' : '');
    if (!idProduk) throw new ApiError('Produk wajib dipilih.', 400);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) throw new ApiError('Tanggal pencatatan wajib diisi.', 400);
    if (!['penjualan', 'kedaluwarsa', 'rusak', 'penyesuaian'].includes(alasan)) {
      throw new ApiError('Alasan stok keluar tidak valid.', 400);
    }
    if (alasan !== 'penjualan' && !keterangan) throw new ApiError('Keterangan keluar wajib diisi.', 400);
    if (qty === null || qty <= 0) throw new ApiError('Jumlah stok keluar harus lebih dari 0.', 400);
    const prod = state.products.find((p) => p.id_produk === idProduk);
    if (!prod) throw new ApiError('Produk tidak ditemukan.', 404);
    if (qty > prod.stok_saat_ini) {
      throw new ApiError(`Jumlah keluar (${qty}) melebihi stok tersedia (${prod.stok_saat_ini}).`, 400);
    }
    prod.stok_saat_ini -= qty;
    const nextId = state.stock_out.reduce((m, s) => Math.max(m, s.id), 0) + 1;
    const rec = {
      id: nextId,
      tanggal_pencatatan: tanggal,
      id_produk: prod.id_produk,
      nama_produk: prod.nama_produk,
      jumlah_keluar: qty,
      satuan: body.satuan || prod.satuan,
      tanggal_kedaluwarsa: body.tanggal_kedaluwarsa || null,
      alasan_keluar: alasan,
      keterangan_keluar: keterangan,
      created_at: new Date().toISOString(),
    };
    state.stock_out.unshift(rec);
    saveState(state);
    return { message: 'Stok keluar berhasil dicatat.', data: rec };
  }

  if (cleanPath === '/history' && method === 'GET') {
    const jenis = String(params.jenis || '').trim();
    const q = String(params.q || '').trim().toLowerCase();
    const page = Math.max(1, toInt(params.page) || 1);
    const limit = Math.min(200, Math.max(1, toInt(params.limit) || 20));
    const all = buildCombinedHistory(state);
    const rekapMap = new Map();
    for (const r of all) {
      rekapMap.set(r.jenis, (rekapMap.get(r.jenis) || 0) + 1);
    }
    const rekap = Array.from(rekapMap.entries()).map(([k, n]) => ({ jenis: k, n }));
    const filtered = all.filter((r) => {
      if (jenis && jenis !== 'semua' && r.jenis !== jenis) return false;
      if (q) {
        return (
          r.referensi.toLowerCase().includes(q) ||
          r.nama_produk.toLowerCase().includes(q) ||
          r.keterangan.toLowerCase().includes(q)
        );
      }
      return true;
    });
    const total = filtered.length;
    return {
      data: filtered.slice((page - 1) * limit, page * limit),
      meta: { total, page, limit, total_pages: Math.max(1, Math.ceil(total / limit)) },
      rekap,
    };
  }

  if (cleanPath === '/procurement' && method === 'GET') {
    const priorityRank = { kritis: 0, perlu_pesan: 1, aman: 2 };
    const rows = state.procurement
      .map((r) => {
        const p = state.products.find((item) => item.id_produk === r.id_produk) || {};
        return {
          ...r,
          nama_produk: p.nama_produk || r.id_produk,
          kategori: p.kategori || '-',
          satuan: p.satuan || 'Unit',
          stok_saat_ini: p.stok_saat_ini ?? 0,
          stok_minimum: p.stok_minimum ?? 0,
          nama_supplier: latestSupplierFor(state, r.id_produk),
        };
      })
      .sort(
        (a, b) =>
          (priorityRank[a.status_prioritas] ?? 2) - (priorityRank[b.status_prioritas] ?? 2) ||
          b.rekomendasi_beli - a.rekomendasi_beli ||
          a.id_produk.localeCompare(b.id_produk)
      );
    const avgLt = state.suppliers.length
      ? Number((state.suppliers.reduce((a, s) => a + (s.lead_time_hari || 0), 0) / state.suppliers.length).toFixed(1))
      : 2.4;
    return {
      data: rows,
      summary: {
        total_produk: rows.length,
        kritis: rows.filter((r) => r.status_prioritas === 'kritis').length,
        perlu_pesan: rows.filter((r) => r.status_prioritas === 'perlu_pesan').length,
        aman: rows.filter((r) => r.status_prioritas === 'aman').length,
        total_rekomendasi_beli: rows.reduce((a, r) => a + (r.rekomendasi_beli || 0), 0),
        rata_rata_lead_time: avgLt,
      },
      generated_at: rows[0] ? rows[0].generated_at : null,
    };
  }

  if (cleanPath === '/procurement/status' && method === 'GET') {
    return { status: 'ok', ai: { status: 'ok', service: 'apotek-ai-api', engine: 'static-demo' } };
  }

  if (cleanPath === '/procurement/insights' && method === 'GET') {
    return {
      status: 'ok',
      source: 'static_demo',
      data: { model_evaluation: state.evaluation_report },
    };
  }

  if (cleanPath === '/procurement/refresh' && method === 'POST') {
    state.procurement = computeProcurement(state);
    saveState(state);
    return {
      status: 'ok',
      source: 'ai_service',
      active_model: 'CatBoost',
      message: 'Prediksi AI berhasil diperbarui (mode pratinjau statis).',
    };
  }

  if (cleanPath === '/chatbot' && method === 'POST') {
    const question = String(body?.question || '').trim();
    if (!question) throw new ApiError('Pertanyaan tidak boleh kosong.', 400);
    return answerChatbotStatic(question, state);
  }

  throw new ApiError('Endpoint pratinjau tidak ditemukan.', 404);
}