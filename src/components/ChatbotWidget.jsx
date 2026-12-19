/**
 * Widget Chatbot RAG Panduan Website dengan Guided Spotlight interaktif.
 * Kontrak: POST /api/chatbot (proxy Express -> FastAPI POST /api/ai/chatbot).
 * 4 intent stateless: panduan_fitur, cara_kerja_ai, info_data_master, out_of_scope.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, BookOpen, Compass, MessageCircleMore, Send, X } from 'lucide-react';
import { api } from '../api/client.js';
import { useGuide } from '../context/GuideContext.jsx';
import { Modal } from './ui.jsx';

const SAPAAN =
  'Halo! Saya asisten panduan Apotek Afhiat Farma.\n' +
  'Pilih topik di bawah atau tanyakan panduan fitur, cara kerja prediksi AI, maupun data master obat/supplier.';

const PANDUAN_CEPAT = [
  {
    label: 'Stok Masuk',
    question: 'Bagaimana cara mencatat stok masuk menggunakan scan nota AI dan tambah produk?',
    steps: [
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
  },
  {
    label: 'Stok Keluar',
    question: 'Bagaimana cara mencatat stok keluar dan memilih alasannya?',
    steps: [
      {
        route: '/stok-keluar?panduan=buka',
        target: 'stok-keluar-produk',
        title: 'Pilih Produk yang Keluar',
        tip: 'Cari dan pilih produk obat yang akan dikeluarkan. Stok tersedia tampil otomatis di bawah kolom.',
      },
      {
        route: '/stok-keluar?panduan=buka',
        target: 'stok-keluar-alasan',
        title: 'Pilih Alasan Keluar',
        tip: 'Pilih Penjualan, Kedaluwarsa, Rusak, atau Penyesuaian.',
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
  },
  {
    label: 'Saran Order',
    question: 'Apa arti prioritas Tinggi, Sedang, dan Normal di menu Saran Order?',
    steps: [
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
  },
  {
    label: 'Stok Menipis',
    question: 'Bagaimana cara melihat produk pada Peringatan Stok Menipis di Dasbor Utama?',
    steps: [
      {
        route: '/dasbor',
        target: 'dasbor-stok-menipis',
        title: 'Peringatan Stok Menipis',
        tip: 'Daftar obat di bawah batas minimum ditampilkan di kartu ini lengkap dengan indikator statusnya.',
      },
    ],
  },
];

const SUMBER_LABEL = {
  rag_gemini_api: 'Asisten RAG (Gemini API)',
  out_of_scope_guardrail: 'Pembatas topik (di luar cakupan)',
  out_of_scope_fallback: 'Pembatas topik (di luar cakupan)',
  knowledge_base_fallback: 'Panduan statis',
  genai_llm: 'GenAI LLM',
  service_unavailable: 'Layanan belum terhubung',
};

function renderInline(text) {
  const parts = String(text || '').split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-ink-main">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={idx} className="rounded bg-white/[0.08] px-1 py-0.5 text-[12px] text-ink-main">
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

function formatLines(content) {
  const raw = String(content || '').trim();
  if (!raw) return [];
  if (raw.includes('->') && !raw.includes('\n')) {
    const parts = raw.split(/\s*->\s*/).filter(Boolean);
    if (parts.length > 1) {
      return parts.map((p, idx) => (idx === 0 ? p : `${idx}. ${p}`));
    }
  }
  return raw.split('\n').filter((line) => line.trim() !== '');
}

function renderMessageContent(content, isUser = false) {
  const lines = formatLines(content);
  return lines.map((line, lineIdx) => {
    const bulletMatch = line.match(/^\s*[\*\-•]\s+(.*)$/);
    if (bulletMatch) {
      return (
        <div key={lineIdx} className="flex items-start gap-2 pl-0.5">
          <span
            aria-hidden="true"
            className={`shrink-0 select-none ${isUser ? 'text-brand-foreground/85' : 'text-ink-muted'}`}
          >
            •
          </span>
          <span className="min-w-0 flex-1">{renderInline(bulletMatch[1])}</span>
        </div>
      );
    }

    const numberedMatch = line.match(/^\s*(\d+)\.\s+(.*)$/);
    if (numberedMatch) {
      return (
        <div key={lineIdx} className="flex items-start gap-1.5 pl-0.5">
          <span
            className={`shrink-0 font-medium ${isUser ? 'text-brand-foreground' : 'text-ink-main'}`}
          >
            {numberedMatch[1]}.
          </span>
          <span className="min-w-0 flex-1">{renderInline(numberedMatch[2])}</span>
        </div>
      );
    }

    return <p key={lineIdx}>{renderInline(line)}</p>;
  });
}

export default function ChatbotWidget() {
  const guideCtx = useGuide();
  const [terbuka, setTerbuka] = useState(false);
  const [pesan, setPesan] = useState([{ role: 'assistant', content: SAPAAN }]);
  const [input, setInput] = useState('');
  const [saran, setSaran] = useState([]);
  const [mengirim, setMengirim] = useState(false);
  const [sumber, setSumber] = useState(null);
  const [panduan, setPanduan] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    if (endRef.current) endRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [pesan, terbuka]);

  const kirim = useCallback(
    async (pertanyaan, fallbackSteps = null) => {
      const teks = String(pertanyaan || '').trim();
      if (!teks || mengirim) return;

      // Kirim riwayat sebelumnya saja (tanpa sapaan awal & tanpa duplikasi pertanyaan aktif)
      const historyPayload = pesan
        .slice(1)
        .slice(-8)
        .map((p) => ({ role: p.role, content: p.content }));

      setPesan((prev) => [...prev, { role: 'user', content: teks }]);
      setInput('');
      setMengirim(true);

      try {
        const res = await api.post('/chatbot', {
          question: teks,
          history: historyPayload,
        });

        const liveGuideAllowed =
          typeof res.live_guide_available === 'boolean'
            ? res.live_guide_available
            : res.intent === 'panduan_fitur';

        const guideSteps = liveGuideAllowed
          ? Array.isArray(res.guide_steps) && res.guide_steps.length
            ? res.guide_steps
            : fallbackSteps
          : null;

        const actions = Array.isArray(res.actions)
          ? res.actions.filter(
              (a) => a && typeof a.label === 'string' && typeof a.route === 'string' && a.route.startsWith('/')
            )
          : [];

        setPesan((prev) => [
          ...prev,
          {
            role: 'assistant',
            content: res.reply,
            guideSteps,
            actions,
          },
        ]);
        setSumber(res.source || null);

        if (Array.isArray(res.suggested_questions) && res.suggested_questions.length) {
          const normalizedText = teks.toLowerCase();
          setSaran(
            res.suggested_questions
              .filter(
                (item) =>
                  typeof item === 'string' &&
                  item.trim() &&
                  item.trim().toLowerCase() !== normalizedText
              )
              .slice(0, 3)
          );
        } else {
          setSaran([]);
        }
      } catch (err) {
        const belumTerhubung = err?.status === 404 || err?.status === 0;
        setPesan((prev) => [
          ...prev,
          {
            role: 'assistant',
            content: belumTerhubung
              ? 'Maaf, layanan asisten panduan belum terhubung ke server backend. Anda tetap dapat membuka halaman Panduan Penggunaan.'
              : 'Maaf, layanan asisten sedang mengalami gangguan. Silakan coba beberapa saat lagi atau buka halaman Panduan Penggunaan.',
          },
        ]);
        setSumber('service_unavailable');
      } finally {
        setMengirim(false);
      }
    },
    [pesan, mengirim]
  );

  const jalankanPanduan = (steps) => {
    if (!steps || !steps.length || !guideCtx) return;
    setTerbuka(false);
    guideCtx.startGuide(steps);
  };

  const tampilkanSaranDinamis = pesan.length > 1 && saran.length > 0;

  return (
    <>
      {!terbuka ? (
        <button
          type="button"
          onClick={() => setTerbuka(true)}
          aria-label="Buka asisten panduan"
          className="fixed bottom-[78px] right-4 z-40 flex h-11 w-11 items-center justify-center rounded-full bg-brand text-brand-foreground shadow-hover transition-colors duration-fast hover:bg-brand-hover lg:bottom-6 lg:right-6 lg:h-12 lg:w-12"
        >
          <MessageCircleMore className="h-[22px] w-[22px] lg:h-6 lg:w-6" strokeWidth={1.85} />
        </button>
      ) : null}

      {terbuka ? (
        <section
          aria-label="Asisten Panduan Website"
          className="fixed inset-x-0 bottom-0 z-40 flex max-h-[80vh] flex-col rounded-t-2xl border border-white/[0.12] bg-canvas-surface/[0.92] shadow-hover backdrop-blur-xl lg:bottom-6 lg:right-6 lg:left-auto lg:h-[536px] lg:w-[396px] lg:rounded-xl"
        >
          <header className="flex items-center justify-between gap-3 rounded-t-2xl bg-brand px-4 py-3 text-brand-foreground lg:rounded-t-xl">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-foreground/15 text-brand-foreground">
                <MessageCircleMore size={20} strokeWidth={1.85} />
              </span>
              <div>
                <h2 className="text-body font-bold text-brand-foreground">Asisten Panduan Website</h2>
                <p className="text-caption text-brand-foreground/80">
                  Chatbot RAG • Apotek Afhiat Farma
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setTerbuka(false)}
              aria-label="Tutup"
              className="flex h-11 w-11 items-center justify-center rounded-full text-brand-foreground/90 transition-colors duration-fast hover:bg-brand-foreground/15"
            >
              <X size={18} strokeWidth={1.5} />
            </button>
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto scroll-thin px-4 py-4">
            {pesan.map((item, index) => (
              <div
                key={`${item.role}-${index}`}
                className={item.role === 'user' ? 'flex justify-end' : 'flex justify-start'}
              >
                <div
                  className={`max-w-[88%] rounded-xl px-3.5 py-2.5 text-body leading-5 ${
                    item.role === 'user'
                      ? 'bg-brand text-brand-foreground'
                      : 'border border-white/[0.1] bg-canvas-subtle/80 text-ink-secondary'
                  }`}
                >
                  <div className="space-y-1">
                    {renderMessageContent(item.content, item.role === 'user')}
                  </div>

                  {item.role === 'assistant' &&
                  ((item.guideSteps && item.guideSteps.length) ||
                    (item.actions && item.actions.length)) ? (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {item.guideSteps && item.guideSteps.length ? (
                        <button
                          type="button"
                          onClick={() => jalankanPanduan(item.guideSteps)}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-brand/90 px-3 text-caption font-semibold text-brand-foreground transition-colors hover:bg-brand"
                        >
                          <Compass size={13} strokeWidth={1.85} />
                          Pandu Langsung di Layar
                        </button>
                      ) : null}
                      {item.actions?.map((action, actIdx) => (
                        <Link
                          key={`${action.route}-${actIdx}`}
                          to={action.route}
                          onClick={() => setTerbuka(false)}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/[0.14] bg-white/[0.06] px-2.5 text-caption font-medium text-ink-main transition-colors hover:border-brand hover:text-brand"
                        >
                          {action.label}
                          <ArrowUpRight size={12} strokeWidth={1.75} />
                        </Link>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>
            ))}
            {mengirim ? (
              <p className="text-caption text-ink-muted">Asisten sedang memproses pertanyaan…</p>
            ) : null}
            {sumber && SUMBER_LABEL[sumber] ? (
              <p className="text-caption text-ink-muted">
                Sumber: {SUMBER_LABEL[sumber]}
              </p>
            ) : null}
            <div ref={endRef} />
          </div>

          <div className="flex flex-wrap gap-1.5 px-4 pb-2">
            {tampilkanSaranDinamis
              ? saran.map((pertanyaan) => (
                  <button
                    key={pertanyaan}
                    type="button"
                    disabled={mengirim}
                    onClick={() => kirim(pertanyaan)}
                    className="max-w-full whitespace-normal break-words rounded-2xl border border-white/[0.14] bg-canvas-surface/85 px-3 py-1.5 text-left text-caption leading-snug font-medium text-ink-main transition-colors duration-fast hover:border-brand hover:bg-brand/15 hover:text-brand disabled:opacity-50"
                  >
                    {pertanyaan}
                  </button>
                ))
              : PANDUAN_CEPAT.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    disabled={mengirim}
                    onClick={() => kirim(item.question, item.steps)}
                    className="inline-flex items-center gap-1 rounded-pill border border-white/[0.14] bg-canvas-surface/85 px-2.5 py-1 text-left text-caption font-medium text-ink-main transition-colors duration-fast hover:border-brand hover:bg-brand/15 hover:text-brand disabled:opacity-50"
                  >
                    <Compass size={12} strokeWidth={1.75} className="text-brand" />
                    {item.label}
                  </button>
                ))}
            <button
              type="button"
              onClick={() => setPanduan(true)}
              className="inline-flex items-center gap-1.5 rounded-pill border border-white/[0.12] bg-canvas-surface/80 px-2.5 py-1 text-caption font-medium text-ink-secondary transition-colors duration-fast hover:border-brand hover:text-brand"
            >
              <BookOpen size={13} strokeWidth={1.5} />
              Panduan
            </button>
          </div>

          <form
            className="flex items-center gap-2 border-t border-white/[0.1] px-4 py-3"
            onSubmit={(e) => {
              e.preventDefault();
              kirim(input);
            }}
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Tulis pertanyaan Anda…"
              aria-label="Tulis pertanyaan untuk asisten"
              maxLength={1000}
              className="h-11 flex-1 rounded-md border border-white/[0.12] bg-canvas-surface px-3 text-body text-ink-main placeholder:text-ink-muted/70 focus:border-brand focus:outline-none"
            />
            <button
              type="submit"
              disabled={mengirim || !input.trim()}
              aria-label="Kirim pertanyaan"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand text-brand-foreground transition-colors duration-fast hover:bg-brand-hover disabled:opacity-50"
            >
              <Send size={16} strokeWidth={1.5} />
            </button>
          </form>
        </section>
      ) : null}

      <Modal
        open={panduan}
        title="Panduan Penggunaan Website"
        subtitle="Ringkasan fitur Apotek Afhiat Farma"
        onClose={() => setPanduan(false)}
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
            <Link to="/panduan" onClick={() => setPanduan(false)} className="link-action">
              Buka halaman Panduan Penggunaan
            </Link>
            <button type="button" className="btn-primary" onClick={() => setPanduan(false)}>
              Tutup
            </button>
          </div>
        }
      >
        <ul className="space-y-3 text-body leading-5 text-ink-secondary">
          <li>
            <span className="font-semibold text-ink-main">Dasbor Utama:</span> ringkasan stok,
            peringatan stok menipis (Kritis / Menipis), insight penjualan, dan ringkasan Saran Order Obat.
          </li>
          <li>
            <span className="font-semibold text-ink-main">Data Produk:</span> CRUD katalog obat
            PRD001–PRD658 beserta satuan beli, satuan jual, isi per kemasan, stok, dan stok minimum.
          </li>
          <li>
            <span className="font-semibold text-ink-main">Stok Masuk:</span> Scan Nota AI (opsional,
            mendukung banyak item), pilih supplier dan tanggal masuk, lalu periksa setiap baris produk.
          </li>
          <li>
            <span className="font-semibold text-ink-main">Stok Keluar:</span> pilih alasan penjualan,
            kedaluwarsa, rusak, atau penyesuaian; keterangan opsional untuk penjualan dan jumlah tidak
            boleh melebihi stok tersedia.
          </li>
          <li>
            <span className="font-semibold text-ink-main">Riwayat Stok:</span> log gabungan penjualan
            TRX, stok masuk, dan stok keluar; dapat diunduh sebagai CSV.
          </li>
          <li>
            <span className="font-semibold text-ink-main">Saran Order Obat:</span> saran beli 3 hari
            dari prediksi AI (CatBoost) + safety stock + lead time dengan prioritas Tinggi, Sedang, atau Normal.
          </li>
          <li>
            <span className="font-semibold text-ink-main">Data Supplier:</span> master PBF beserta kontak,
            alamat, dan lead time pengiriman.
          </li>
        </ul>
      </Modal>
    </>
  );
}