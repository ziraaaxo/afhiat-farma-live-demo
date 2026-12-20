/**
 * Rekomendasi Pengadaan Obat (AI): hasil prediksi model Python + safety stock,
 * lead time, prioritas, dan tombol Scan Nota / Catat Stok Masuk langsung.
 */

import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Sparkles } from 'lucide-react';
import { api } from '../api/client.js';
import PageLayout from '../components/PageLayout.jsx';
import StatusDot from '../components/StatusDot.jsx';
import { EmptyState, Toast } from '../components/ui.jsx';

export default function ProcurementView() {
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState(null);
  const [aiStatus, setAiStatus] = useState(null);
  const [memuat, setMemuat] = useState(true);
  const [memperbarui, setMemperbarui] = useState(false);
  const [toast, setToast] = useState(null);

  const muat = useCallback(async () => {
    setMemuat(true);
    try {
      const [res, status] = await Promise.all([
        api.get('/procurement'),
        api.get('/procurement/status'),
      ]);
      setRows(res.data);
      setSummary(res.summary);
      setAiStatus(status);
    } catch (err) {
      setToast({ tone: 'error', message: err.message });
    } finally {
      setMemuat(false);
    }
  }, []);

  useEffect(() => {
    muat();
  }, [muat]);

  const perbarui = async () => {
    setMemperbarui(true);
    try {
      const res = await api.post('/procurement/refresh', {});
      setToast({
        tone: res.source === 'ai_service' ? 'success' : 'info',
        message: res.message,
      });
      await muat();
    } catch (err) {
      setToast({ tone: 'error', message: err.message });
    } finally {
      setMemperbarui(false);
    }
  };

  const totalUnit = summary ? summary.total_rekomendasi_beli : 0;
  const leadTimeRata = String(
    summary ? summary.rata_rata_lead_time ?? 0 : 0
  ).replace('.', ',');

  return (
    <PageLayout 
      title="Saran Order Obat"
      subtitle={
        aiStatus?.status === 'ok'
          ? `REST API Python aktif (${aiStatus.ai?.engine || 'service'}) • Model: CatBoost`
          : 'REST API Python belum aktif — memakai perhitungan cadangan Moving Average / Stok Minimum'
      }
      actions={
        <button
          type="button"
          data-guide-target="pengadaan-refresh"
          onClick={perbarui}
          disabled={memperbarui}
          className="btn-primary"
        >
          <RefreshCw size={16} strokeWidth={1.5} className={memperbarui ? 'animate-spin' : ''} />
          {memperbarui ? 'Memperbarui…' : 'Perbarui Prediksi AI'}
        </button>
      }
    >
      <div className="rounded-[20px] border border-white/[0.11] bg-canvas-surface/[0.86] shadow-card">
        <div className="grid grid-cols-3 divide-x divide-white/[0.08]">
          <div className="px-2.5 py-3 sm:px-5 sm:py-4">
            <p className="text-[11px] leading-tight text-ink-muted sm:text-caption">Perlu Dipesan</p>
            <p className="mt-1 text-lg font-bold leading-6 text-ink-main sm:mt-1.5 sm:text-2xl sm:leading-8 tabular-nums">
              {summary ? summary.kritis + summary.perlu_pesan : 0}{' '}
              <span className="text-xs font-semibold text-ink-secondary sm:text-base">Produk</span>
            </p>
            <p className="mt-0.5 truncate text-[10px] leading-tight text-ink-muted sm:mt-1 sm:text-caption">
              {summary ? `${summary.kritis} kritis • ${summary.perlu_pesan} pesan` : '-'}
            </p>
          </div>
          <div className="px-2.5 py-3 sm:px-5 sm:py-4">
            <p className="text-[11px] leading-tight text-ink-muted sm:text-caption">Estimasi Beli</p>
            <p className="mt-1 text-lg font-bold leading-6 text-ink-main sm:mt-1.5 sm:text-2xl sm:leading-8 tabular-nums">
              {totalUnit}{' '}
              <span className="text-xs font-semibold text-ink-secondary sm:text-base">Unit</span>
            </p>
            <p className="mt-0.5 truncate text-[10px] leading-tight text-ink-muted sm:mt-1 sm:text-caption">
              Horizon 3 hari
            </p>
          </div>
          <div className="px-2.5 py-3 sm:px-5 sm:py-4">
            <p className="text-[11px] leading-tight text-ink-muted sm:text-caption">Lead Time</p>
            <p className="mt-1 text-lg font-bold leading-6 text-ink-main sm:mt-1.5 sm:text-2xl sm:leading-8 tabular-nums">
              {leadTimeRata}{' '}
              <span className="text-xs font-semibold text-ink-secondary sm:text-base">Hari</span>
            </p>
            <p className="mt-0.5 truncate text-[10px] leading-tight text-ink-muted sm:mt-1 sm:text-caption">
              Supplier resmi
            </p>
          </div>
        </div>
      </div>

      {rows.some((r) => (r.rekomendasi_beli || 0) > 0) ? (
        <section className="mt-4 rounded-[20px] border border-white/[0.11] bg-canvas-surface/[0.86] p-4 shadow-card sm:p-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-h3 font-bold text-ink-main">Perbandingan Stok Kini vs Saran Order</h2>
              <p className="mt-0.5 text-caption text-ink-muted">
                Obat prioritas teratas yang perlu segera dipesan ke supplier
              </p>
            </div>
            <div className="flex items-center gap-4 text-caption text-ink-secondary">
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm bg-amber-400" />
                Stok Kini
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm bg-[#38BDF8]" />
                Saran Order
              </span>
            </div>
          </div>

          {(() => {
            const deskRows = rows.filter((r) => (r.rekomendasi_beli || 0) > 0).slice(0, 6);
            const mobRows = deskRows.slice(0, 4);
            const rawMax = Math.max(
              ...deskRows.map((r) => Math.max(Number(r.stok_saat_ini || 0), Number(r.rekomendasi_beli || 0))),
              4
            );
            const step = rawMax <= 8 ? 2 : Math.ceil(rawMax / 4 / 5) * 5;
            const yMax = Math.max(step * 4, rawMax);
            const yTicks = [0, 1, 2, 3, 4].map((i) => i * step);

            const renderComparisonSvg = ({
              data,
              w,
              h,
              padLeft,
              padRight,
              padTop,
              padBottom,
              maxBarW,
              barGap,
              axisFontSize,
              valFontSize,
              labelFontSize,
              subFontSize,
            }) => {
              const plotW = w - padLeft - padRight;
              const plotBottom = h - padBottom;
              const plotH = plotBottom - padTop;
              const groupW = plotW / Math.max(data.length, 1);
              const barW = Math.min(maxBarW, groupW * 0.28);

              return (
                <svg
                  viewBox={`0 0 ${w} ${h}`}
                  className="h-auto w-full select-none overflow-visible"
                  role="img"
                  aria-label="Grafik batang tegak perbandingan stok kini dan saran order"
                >
                  {yTicks.map((tick) => {
                    const ty = plotBottom - (tick / yMax) * plotH;
                    return (
                      <g key={tick}>
                        <line
                          x1={padLeft}
                          y1={ty}
                          x2={w - padRight}
                          y2={ty}
                          stroke="rgba(255, 255, 255, 0.08)"
                          strokeWidth="1"
                        />
                        <text
                          x={padLeft - 8}
                          y={ty + 4}
                          textAnchor="end"
                          fill="#94A3B8"
                          fontSize={axisFontSize}
                          style={{ fontVariantNumeric: 'tabular-nums' }}
                        >
                          {tick}
                        </text>
                      </g>
                    );
                  })}

                  {data.map((row, idx) => {
                    const stokVal = Number(row.stok_saat_ini || 0);
                    const orderVal = Number(row.rekomendasi_beli || 0);
                    const stokH = Math.max(4, (stokVal / yMax) * plotH);
                    const orderH = Math.max(4, (orderVal / yMax) * plotH);
                    const cx = padLeft + groupW * (idx + 0.5);
                    const xStok = cx - barGap / 2 - barW;
                    const xOrder = cx + barGap / 2;
                    const yStok = plotBottom - stokH;
                    const yOrder = plotBottom - orderH;
                    const shortName = row.nama_produk.split(/\s+/).slice(0, 1)[0];

                    return (
                      <g key={row.id_produk} className="group">
                        <title>
                          {`${row.nama_produk}: Stok Kini ${stokVal} ${row.satuan}, Saran Order +${orderVal} ${row.satuan}`}
                        </title>
                        <rect
                          x={xStok}
                          y={yStok}
                          width={barW}
                          height={stokH}
                          rx="4"
                          fill="#F59E0B"
                          fillOpacity="0.92"
                          className="transition-opacity duration-150 group-hover:fill-opacity-100"
                        />
                        <text
                          x={xStok + barW / 2}
                          y={yStok - 6}
                          textAnchor="middle"
                          fill="#FCD34D"
                          fontSize={valFontSize}
                          fontWeight="600"
                          style={{ fontVariantNumeric: 'tabular-nums' }}
                        >
                          {stokVal}
                        </text>

                        <rect
                          x={xOrder}
                          y={yOrder}
                          width={barW}
                          height={orderH}
                          rx="4"
                          fill="#38BDF8"
                          fillOpacity="0.95"
                          className="transition-opacity duration-150 group-hover:fill-opacity-100"
                        />
                        <text
                          x={xOrder + barW / 2}
                          y={yOrder - 6}
                          textAnchor="middle"
                          fill="#7DD3FC"
                          fontSize={valFontSize}
                          fontWeight="700"
                          style={{ fontVariantNumeric: 'tabular-nums' }}
                        >
                          +{orderVal}
                        </text>

                        <text
                          x={cx}
                          y={plotBottom + 18}
                          textAnchor="middle"
                          fill="#CBD5E1"
                          fontSize={labelFontSize}
                          fontWeight="500"
                        >
                          {shortName}
                        </text>
                        <text
                          x={cx}
                          y={plotBottom + 33}
                          textAnchor="middle"
                          fill="#94A3B8"
                          fontSize={subFontSize}
                        >
                          {row.satuan}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              );
            };

            return (
              <div className="mt-3 w-full">
                {/* Grafik proporsional untuk mobile (< 640px), maks 4 produk agar besar & pas tanpa geser */}
                <div className="sm:hidden">
                  {renderComparisonSvg({
                    data: mobRows,
                    w: 340,
                    h: 225,
                    padLeft: 28,
                    padRight: 8,
                    padTop: 30,
                    padBottom: 44,
                    maxBarW: 20,
                    barGap: 5,
                    axisFontSize: 11,
                    valFontSize: 11.5,
                    labelFontSize: 11,
                    subFontSize: 10,
                  })}
                </div>

                {/* Grafik penuh untuk tablet & desktop (>= 640px) */}
                <div className="hidden sm:block">
                  {renderComparisonSvg({
                    data: deskRows,
                    w: 760,
                    h: 240,
                    padLeft: 38,
                    padRight: 18,
                    padTop: 36,
                    padBottom: 44,
                    maxBarW: 24,
                    barGap: 6,
                    axisFontSize: 12,
                    valFontSize: 12,
                    labelFontSize: 12.5,
                    subFontSize: 11,
                  })}
                </div>
              </div>
            );
          })()}
        </section>
      ) : null}

      <div className="mt-4 md:mt-5 md:app-card md:overflow-hidden" data-guide-target="pengadaan-tabel"> 
        {/* Daftar kartu vertikal khusus mobile (< 768px) */}
        <div className="space-y-2.5 md:hidden">
          {memuat ? (
            <p className="py-6 text-center text-body text-ink-muted">Memuat rekomendasi…</p>
          ) : rows.length === 0 ? (
            <EmptyState
              title="Belum ada rekomendasi"
              description="Klik Perbarui Prediksi AI untuk menghitung kebutuhan pengadaan."
            />
          ) : (
            rows.map((row) => {
              const kritis = row.status_prioritas === 'kritis';
              const perlu = row.status_prioritas === 'perlu_pesan';
              return (
                <article
                  key={row.id_produk}
                  className={`app-card px-3.5 py-3 ${
                    kritis
                      ? 'border-l-4 border-l-status-return'
                      : perlu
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
                        row.rekomendasi_beli > 0 ? 'text-ink-main' : 'text-ink-muted'
                      }`}
                    >
                      {row.rekomendasi_beli > 0 ? `+${row.rekomendasi_beli} ${row.satuan}` : 'Aman'}
                    </p>
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <p className="min-w-0 truncate text-caption text-ink-muted">
                      Stok: {row.stok_saat_ini} • Prediksi: {Math.round(row.prediksi_kebutuhan)} • Safety:{' '}
                      {row.safety_stock} • {row.nama_supplier || '-'} ({row.lead_time_hari}H)
                    </p>
                    <StatusDot
                      tone={kritis ? 'return' : perlu ? 'attention' : 'safe'}
                      label={kritis ? 'Tinggi' : perlu ? 'Sedang' : 'Normal'}
                      colored
                      nowrap
                      className="shrink-0"
                    />
                  </div>
                </article>
              );
            })
          )}
        </div>

        {/* Tabel desktop (>= 768px) — header bersih tanpa kotak keliling */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-white/[0.08] bg-transparent">
                <th className="table-head whitespace-nowrap py-3 pl-4 pr-2">IDProduk</th>
                <th className="table-head whitespace-nowrap px-2 py-3">NamaProduk</th>
                <th className="table-head whitespace-nowrap px-2 py-3">Stok Kini</th>
                <th className="table-head whitespace-nowrap px-2 py-3">Prediksi 3H</th>
                <th className="table-head whitespace-nowrap px-2 py-3">Safety Stock</th>
                <th className="table-head whitespace-nowrap px-2 py-3">Lead Time</th>
                <th className="table-head whitespace-nowrap px-2 py-3">Saran Beli</th>
                <th className="table-head whitespace-nowrap px-2 py-3">Supplier</th>
                <th className="table-head whitespace-nowrap py-3 pl-2 pr-4">Prioritas</th>
              </tr>
            </thead>
            <tbody>
              {memuat ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-body text-ink-muted">
                    Memuat rekomendasi…
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={9}>
                    <EmptyState
                      title="Belum ada rekomendasi"
                      description="Klik Perbarui Prediksi AI untuk menghitung kebutuhan pengadaan."
                    />
                  </td>
                </tr>
              ) : (
                rows.map((row) => {
                  const kritis = row.status_prioritas === 'kritis';
                  const perlu = row.status_prioritas === 'perlu_pesan';
                  return (
                    <tr
                      key={row.id_produk}
                      className={`border-t border-white/[0.06] ${
                        kritis
                          ? 'border-l-4 border-l-status-return'
                          : perlu
                            ? 'border-l-4 border-l-status-attention'
                            : ''
                      }`}
                    >
                      <td className="table-cell whitespace-nowrap py-3 pl-4 pr-2 text-[13px] text-ink-muted">
                        {row.id_produk}
                      </td>
                      <td className="table-cell min-w-[140px] px-2 py-3 text-[13px] font-semibold text-ink-main">
                        {row.nama_produk}
                      </td>
                      <td className="table-cell whitespace-nowrap px-2 py-3 text-[13px]">
                        {row.stok_saat_ini} {row.satuan}
                      </td>
                      <td className="table-cell whitespace-nowrap px-2 py-3 text-[13px]">
                        {Math.round(row.prediksi_kebutuhan)} {row.satuan}
                      </td>
                      <td className="table-cell whitespace-nowrap px-2 py-3 text-[13px]">
                        {row.safety_stock} {row.satuan}
                      </td>
                      <td className="table-cell whitespace-nowrap px-2 py-3 text-[13px]">
                        {row.lead_time_hari} Hari
                      </td>
                      <td className="table-cell whitespace-nowrap px-2 py-3 text-[13px] font-bold text-ink-main">
                        {row.rekomendasi_beli > 0 ? `+${row.rekomendasi_beli} ${row.satuan}` : '-'}
                      </td>
                      <td className="table-cell px-2 py-3 text-[13px]">{row.nama_supplier || '-'}</td>
                      <td className="table-cell whitespace-nowrap py-3 pl-2 pr-4 text-[13px]">
                        <StatusDot
                          tone={kritis ? 'return' : perlu ? 'attention' : 'safe'}
                          label={kritis ? 'Tinggi' : perlu ? 'Sedang' : 'Normal'}
                          colored
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="mt-3 app-card px-4 py-3 md:mt-0 md:rounded-none md:border-x-0 md:border-b-0 md:border-t md:border-white/[0.08] md:bg-transparent md:shadow-none md:backdrop-blur-none">
          <p className="flex flex-wrap items-center gap-2 text-caption text-ink-muted">
            <Sparkles size={14} strokeWidth={1.5} className="shrink-0" />
            Perhitungan saran order menggunakan prediksi kebutuhan 3 hari (CatBoost) + safety stock + lead time supplier resmi.
          </p>
        </div>
      </div>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </PageLayout>
  );
}
