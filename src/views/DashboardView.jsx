/**
 * Dasbor Utama: 4 KPI semi-transparan bersudut 20px + sparkline, peringatan stok menipis
 * (warna standar Kritis/Menipis/Aman), grafik donat insight penjualan, dan ringkasan
 * rekomendasi pengadaan AI dengan header tabel bersih.
 */

import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownToLine, ArrowRight, ArrowUpFromLine } from 'lucide-react';
import { api } from '../api/client.js';
import PageLayout from '../components/PageLayout.jsx';
import StatusDot from '../components/StatusDot.jsx';
import { EmptyState } from '../components/ui.jsx';

const DONUT_COLORS = ['#DC2626', '#F59E0B', '#14B8A6', '#64748B'];

function rupiah(nilai) {
  return `Rp ${Number(nilai || 0).toLocaleString('id-ID')}`;
}

function rupiahSingkat(nilai) {
  const n = Number(nilai || 0);
  if (n >= 1000000) return `Rp ${(n / 1000000).toFixed(1).replace('.', ',')}jt`;
  if (n >= 1000) return `Rp ${Math.round(n / 1000)}rb`;
  return `Rp ${n}`;
}

function Sparkline({ points = [] }) {
  const series = points.length >= 2 ? points : [142000, 168000, 155000, 210000, 234000, 258000, 284000];
  const min = Math.min(...series);
  const max = Math.max(...series);
  const span = max - min || 1;
  const w = 64;
  const h = 24;
  const pad = 2;
  const coords = series.map((val, i) => {
    const x = pad + (i / (series.length - 1)) * (w - pad * 2);
    const y = h - pad - ((val - min) / span) * (h - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      aria-hidden="true"
      className="h-4 w-10 shrink-0 overflow-visible sm:h-5 sm:w-12"
    >
      <polyline
        fill="none"
        stroke="#16A34A"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={coords.join(' ')}
      />
    </svg>
  );
}

function DonutChart({ slices }) {
  const r = 44;
  const c = 2 * Math.PI * r;
  let offset = 0;

  return (
    <div className="relative flex h-32 w-32 shrink-0 items-center justify-center p-1">
      <svg
        width="120"
        height="120"
        viewBox="0 0 120 120"
        aria-hidden="true"
        className="overflow-visible"
      >
        <circle cx="60" cy="60" r={r} fill="none" stroke="rgba(255, 255, 255, 0.08)" strokeWidth="16" />
        {slices.map((slice) => {
          const segLen = (slice.persentase / 100) * c;
          const el = (
            <circle
              key={slice.kategori}
              cx="60"
              cy="60"
              r={r}
              fill="none"
              stroke={slice.color}
              strokeWidth="16"
              strokeDasharray={`${segLen} ${c - segLen}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 60 60)"
            />
          );
          offset += segLen;
          return el;
        })}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-[15px] font-bold leading-4 text-ink-main">100%</span>
        <span className="mt-0.5 text-[11px] leading-3 text-ink-muted">Total</span>
      </div>
    </div>
  );
}

function buildSplinePath(pts, plotTop, plotBottom) {
  if (!pts.length) return '';
  if (pts.length === 1) return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  const segs = [`M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`];
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = Math.min(plotBottom, Math.max(plotTop, p1.y + (p2.y - p0.y) / 6));
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = Math.min(plotBottom, Math.max(plotTop, p2.y - (p3.y - p1.y) / 6));
    segs.push(
      `C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`
    );
  }
  return segs.join(' ');
}

function SalesTrendChart({ trend, days, onChangeDays }) {
  const gradId = useId();
  const series = Array.isArray(trend?.data) ? trend.data : [];

  const peakIndex = useMemo(() => {
    if (!series.length) return -1;
    let bestIdx = 0;
    for (let i = 1; i < series.length; i += 1) {
      if ((series[i].total_nominal || 0) > (series[bestIdx].total_nominal || 0)) {
        bestIdx = i;
      }
    }
    return bestIdx;
  }, [series]);

  const [hoveredIdx, setHoveredIdx] = useState(null);
  useEffect(() => {
    setHoveredIdx(null);
  }, [days, series.length]);

  const activeIdx =
    hoveredIdx !== null && hoveredIdx >= 0 && hoveredIdx < series.length ? hoveredIdx : peakIndex;

  const rawMax = Math.max(...series.map((d) => Number(d.total_nominal || 0)), 100000);
  const step = rawMax <= 400000 ? 100000 : Math.ceil(rawMax / 4 / 50000) * 50000;
  const yMax = Math.max(step * 4, rawMax);
  const yTicks = [0, 1, 2, 3, 4].map((idx) => idx * step);

  const pct = Number(trend?.persentase_perubahan || 0);
  const pctLabel = pct >= 0 ? `+${pct}%` : `${pct}%`;

  const renderTrendSvg = ({
    w,
    h,
    padLeft,
    padRight,
    padTop,
    padBottom,
    fontSize,
    pillFontSize,
    maxXLabels,
    gradSuffix,
  }) => {
    const plotW = w - padLeft - padRight;
    const plotBottom = h - padBottom;
    const plotH = plotBottom - padTop;
    const localGradId = `${gradId}-${gradSuffix}`;

    const pts = series.map((item, idx) => {
      const ratioX = series.length > 1 ? idx / (series.length - 1) : 0.5;
      const x = padLeft + ratioX * plotW;
      const val = Number(item.total_nominal || 0);
      const y = plotBottom - (val / yMax) * plotH;
      return { ...item, x, y };
    });

    const linePath = buildSplinePath(pts, padTop, plotBottom);
    const areaPath =
      pts.length > 0
        ? `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${plotBottom.toFixed(1)} L ${pts[0].x.toFixed(1)} ${plotBottom.toFixed(1)} Z`
        : '';

    const xLabelStride = series.length <= maxXLabels + 2 ? 1 : Math.ceil(series.length / maxXLabels);
    const activePoint = activeIdx >= 0 ? pts[activeIdx] : null;

    return (
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="h-auto w-full select-none overflow-visible"
        role="img"
        aria-label={`Grafik tren penjualan harian ${days} hari terakhir`}
      >
        <defs>
          <linearGradient id={localGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {yTicks.map((tick) => {
          const ty = plotBottom - (tick / yMax) * plotH;
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                y1={ty}
                x2={w - padRight}
                y2={ty}
                stroke="rgba(255, 255, 255, 0.07)"
                strokeWidth="1"
              />
              <text
                x={padLeft - 8}
                y={ty + 4}
                textAnchor="end"
                fill="#94A3B8"
                fontSize={fontSize}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {tick === 0 ? 'Rp 0' : rupiahSingkat(tick)}
              </text>
            </g>
          );
        })}

        {areaPath ? <path d={areaPath} fill={`url(#${localGradId})`} /> : null}
        {linePath ? (
          <path
            d={linePath}
            fill="none"
            stroke="#38BDF8"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null}

        {activePoint ? (
          <line
            x1={activePoint.x}
            y1={padTop}
            x2={activePoint.x}
            y2={plotBottom}
            stroke="rgba(56, 189, 248, 0.35)"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
        ) : null}

        {pts.map((pt, idx) => {
          const showXLabel = idx % xLabelStride === 0 || idx === pts.length - 1;
          const isActive = idx === activeIdx;
          return (
            <g key={pt.tanggal}>
              {showXLabel ? (
                <text
                  x={pt.x}
                  y={h - 8}
                  textAnchor={idx === 0 ? 'start' : idx === pts.length - 1 ? 'end' : 'middle'}
                  fill="#94A3B8"
                  fontSize={fontSize}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {pt.label_tanggal}
                </text>
              ) : null}

              <circle
                cx={pt.x}
                cy={pt.y}
                r={isActive ? 5 : series.length <= 10 ? 3.5 : 2.5}
                fill={isActive ? '#38BDF8' : '#0B0F17'}
                stroke="#38BDF8"
                strokeWidth={isActive ? 2.5 : 2}
              />

              <circle
                cx={pt.x}
                cy={pt.y}
                r="16"
                fill="transparent"
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIdx(idx)}
                onFocus={() => setHoveredIdx(idx)}
                onClick={() => setHoveredIdx(idx)}
                tabIndex={0}
                aria-label={`${pt.label_tanggal}: ${rupiah(pt.total_nominal)} (${pt.jumlah_transaksi} transaksi)`}
              />
            </g>
          );
        })}

        {activePoint ? (() => {
          const labelText = `${activePoint.label_tanggal} • ${rupiahSingkat(activePoint.total_nominal)}`;
          const pillW = Math.max(120, labelText.length * (pillFontSize * 0.62) + 22);
          const pillX = Math.min(w - padRight - pillW, Math.max(padLeft, activePoint.x - pillW / 2));
          const pillY = Math.max(4, activePoint.y - 34);
          return (
            <g className="pointer-events-none">
              <rect
                x={pillX}
                y={pillY}
                width={pillW}
                height="24"
                rx="12"
                fill="#0F172A"
                fillOpacity="0.92"
                stroke="rgba(56, 189, 248, 0.45)"
                strokeWidth="1"
              />
              <text
                x={pillX + pillW / 2}
                y={pillY + 16}
                textAnchor="middle"
                fill="#F8FAFC"
                fontSize={pillFontSize}
                fontWeight="600"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {labelText}
              </text>
            </g>
          );
        })() : null}
      </svg>
    );
  };

  return (
    <section className="mt-6 rounded-[20px] border border-white/[0.11] bg-canvas-surface/[0.86] p-5 shadow-card">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-h3 font-bold text-ink-main">Tren Penjualan Harian</h2>
          <p className="mt-1 text-caption text-ink-muted tabular-nums">
            Total {days} hari: <span className="font-semibold text-ink-secondary">{rupiah(trend?.total_nominal)}</span>{' '}
            • Rata-rata {rupiah(trend?.rata_rata_harian)}/hari ({pctLabel})
          </p>
        </div>
        <div
          role="group"
          aria-label="Rentang waktu tren penjualan"
          className="inline-flex self-start rounded-xl border border-white/[0.08] bg-white/[0.04] p-1 sm:self-auto"
        >
          {[7, 30].map((opt) => {
            const aktif = days === opt;
            return (
              <button
                key={opt}
                type="button"
                onClick={() => onChangeDays(opt)}
                aria-pressed={aktif}
                className={`min-h-[32px] rounded-lg px-3 text-caption transition-colors duration-fast ${
                  aktif
                    ? 'border border-[#38BDF8]/40 bg-[#38BDF8]/15 font-semibold text-[#7DD3FC]'
                    : 'border border-transparent font-medium text-ink-muted hover:text-ink-main'
                }`}
              >
                {opt} Hari
              </button>
            );
          })}
        </div>
      </div>

      {series.length === 0 ? (
        <div className="mt-4">
          <EmptyState title="Belum ada data tren" description="Transaksi penjualan harian akan tampil di sini." />
        </div>
      ) : (
        <div className="mt-3 w-full">
          {/* Grafik proporsional untuk mobile (< 640px) agar tinggi lega dan nol geser ke kanan */}
          <div className="sm:hidden">
            {renderTrendSvg({
              w: 340,
              h: 210,
              padLeft: 52,
              padRight: 12,
              padTop: 36,
              padBottom: 28,
              fontSize: 11,
              pillFontSize: 11,
              maxXLabels: 4,
              gradSuffix: 'mob',
            })}
          </div>
          {/* Grafik penuh untuk tablet & desktop (>= 640px) */}
          <div className="hidden sm:block">
            {renderTrendSvg({
              w: 820,
              h: 270,
              padLeft: 72,
              padRight: 24,
              padTop: 42,
              padBottom: 36,
              fontSize: 13,
              pillFontSize: 12.5,
              maxXLabels: 6,
              gradSuffix: 'desk',
            })}
          </div>
        </div>
      )}
    </section>
  );
}

function Kpi({ label, value, mobileValue, sub, dotTone, subClassName = 'text-ink-muted', sparkline }) {
  return (
    <div className="min-w-0 overflow-hidden rounded-[20px] border border-white/[0.11] bg-canvas-surface/[0.86] p-3.5 shadow-card sm:p-4">
      <p className="text-caption leading-4 text-ink-muted">{label}</p>
      <div className="mt-1.5 flex items-center justify-between gap-1.5 sm:gap-2">
        <p className="min-w-0 whitespace-nowrap text-[16px] font-bold leading-7 text-ink-main sm:text-[19px] sm:leading-7 xl:text-[20px]">
          {mobileValue ? (
            <>
              <span className="sm:hidden">{mobileValue}</span>
              <span className="hidden sm:inline">{value}</span>
            </>
          ) : (
            value
          )}
        </p>
        {sparkline ? <Sparkline points={sparkline} /> : null}
      </div>
      <div className="mt-1">
        {dotTone ? (
          <StatusDot tone={dotTone} label={sub} colored className="text-caption" />
        ) : (
          <p className={`text-caption leading-4 ${subClassName}`}>{sub}</p>
        )}
      </div>
    </div>
  );
}

export default function DashboardView() {
  const [data, setData] = useState(null);
  const [trendDays, setTrendDays] = useState(7);
  const [error, setError] = useState('');

  const muat = useCallback(async (days = 7) => {
    setError('');
    try {
      const res = await api.get(`/dashboard?days=${days}`);
      setData(res);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    muat(trendDays);
  }, [muat, trendDays]);

  const donutSlices = useMemo(() => {
    const raw = data?.insight_penjualan?.distribusi_kategori || [];
    if (!raw.length) return [];
    const grouped =
      raw.length <= 4
        ? raw.map((item) => ({ ...item }))
        : [
            ...raw.slice(0, 3).map((item) => ({ ...item })),
            {
              kategori: 'Lainnya',
              total_unit: raw.slice(3).reduce((a, r) => a + (r.total_unit || 0), 0),
              total_nominal: raw.slice(3).reduce((a, r) => a + (r.total_nominal || 0), 0),
            },
          ];
    const totalUnit = grouped.reduce((a, r) => a + (r.total_unit || 0), 0);
    let running = 0;
    return grouped.map((item, idx) => {
      const pct =
        idx === grouped.length - 1
          ? Math.max(0, 100 - running)
          : totalUnit
            ? Math.round(((item.total_unit || 0) / totalUnit) * 100)
            : 0;
      running += pct;
      return {
        ...item,
        persentase: pct,
        color: DONUT_COLORS[idx % DONUT_COLORS.length],
      };
    });
  }, [data]);

  if (error) {
    return (
      <PageLayout title="Dasbor Pemantauan Stok & Insight Penjualan">
        <p className="rounded-md border border-brand-crimson/40 bg-brand-crimson/5 px-3 py-2 text-body text-brand-crimson">
          {error}
        </p>
      </PageLayout>
    );
  }

  if (!data) {
    return (
      <PageLayout title="Dasbor Pemantauan Stok & Insight Penjualan">
        <p className="text-body text-ink-muted">Memuat data dasbor…</p>
      </PageLayout>
    );
  }

  const { kpi, low_stock: lowStock, insight_penjualan: insight, rekomendasi_ai: rekomendasi } = data;
  const activeTrend =
    trendDays === 30
      ? data.sales_trend_30d || data.sales_trend
      : data.sales_trend_7d || data.sales_trend;
  const maxSkuLabel = `PRD001–PRD${String(kpi.total_produk || 658).padStart(3, '0')} terdaftar`;

  return (
    <PageLayout
      title={
        <span className="block">
          <span className="sm:hidden">Dasbor Stok Obat</span>
          <span className="hidden sm:inline">Dasbor Pemantauan Stok &amp; Insight Penjualan</span>
        </span>
      }
      subtitle={`Apotek Afhiat Farma • Periode ${kpi.periode || '-'} • Stok terbaru otomatis`}
      actions={
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
          <Link to="/stok-keluar" className="btn-secondary px-3 text-[13px] sm:px-4 sm:text-body">
            <ArrowUpFromLine size={15} strokeWidth={1.5} />
            <span>Stok Keluar</span>
          </Link>
          <Link to="/stok-masuk" className="btn-primary px-3 text-[13px] sm:px-4 sm:text-body">
            <ArrowDownToLine size={15} strokeWidth={1.5} />
            <span>Stok Masuk</span>
          </Link>
        </div>
      }
    >
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Kpi
          label="Total Penjualan"
          value={rupiah(kpi.penjualan_total_nominal)}
          mobileValue={rupiahSingkat(kpi.penjualan_total_nominal)}
          sub={`${kpi.penjualan_total_unit} item • ${kpi.jumlah_transaksi} transaksi TRX`}
          sparkline={kpi.sparkline}
        />
        <Kpi
          label="Stok Menipis (< Min)"
          value={`${kpi.stok_menipis} Produk`}
          sub={kpi.stok_menipis > 0 ? 'Perlu tindakan order' : 'Semua stok aman'}
          dotTone={kpi.stok_menipis > 0 ? 'attention' : 'safe'}
        />
        <Kpi
          label="Total Produk Aktif"
          value={`${kpi.total_produk} SKU`}
          sub={maxSkuLabel}
        />
        <Kpi
          label="Saran Order"
          value={`${kpi.total_prioritas_pengadaan} Prioritas`}
          sub={`Siap order ke ${kpi.total_supplier || 5} supplier`}
          subClassName="text-emerald-400 font-medium"
        />
      </div>

      <SalesTrendChart trend={activeTrend} days={trendDays} onChangeDays={setTrendDays} />

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <section data-guide-target="dasbor-stok-menipis" className="app-card flex min-w-0 flex-col p-5 xl:h-[412px]">
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
            <h2 className="text-h3 font-bold text-ink-main">Peringatan Stok Menipis (Low-Stock Alert)</h2>
            <StatusDot
              tone="return"
              label={`${lowStock.length} Obat < Minimum`}
              colored
              nowrap
              className="shrink-0"
            />
          </div>
          <div className="scroll-thin mt-4 min-h-0 flex-1 space-y-2.5 overflow-y-auto pr-1">
            {lowStock.length === 0 ? (
              <EmptyState
                title="Tidak ada stok menipis"
                description="Semua produk berada di atas batas stok minimum."
              />
            ) : (
              lowStock.map((item) => {
                const isKritis = item.label === 'kritis';
                const pct = Math.max(
                  0,
                  Math.min(
                    100,
                    Number.isFinite(Number(item.persentase))
                      ? Number(item.persentase)
                      : item.stok_minimum > 0
                        ? Math.round((item.stok_saat_ini / item.stok_minimum) * 100)
                        : 0
                  )
                );
                const barColor = item.warna || (isKritis ? '#E11D48' : '#D97706');
                return (
                  <div
                    key={item.id_produk}
                    className={`flex flex-col gap-2.5 rounded-md border border-white/[0.08] border-l-4 bg-white/[0.03] px-4 py-3 ${
                      isKritis ? 'border-l-status-return' : 'border-l-status-attention'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="truncate text-body font-semibold text-ink-main">
                          {item.id_produk} • {item.nama_produk}
                        </p>
                        <p className="mt-0.5 truncate text-caption text-ink-muted">
                          {item.kategori} • Min: {item.stok_minimum} {item.satuan}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p
                          className={`text-body font-bold ${
                            isKritis ? 'text-rose-400' : 'text-amber-400'
                          }`}
                        >
                          Sisa {item.stok_saat_ini} {item.satuan}
                        </p>
                        <StatusDot
                          tone={isKritis ? 'return' : 'attention'}
                          label={isKritis ? 'Kritis' : 'Menipis'}
                          colored
                          className="justify-end"
                        />
                      </div>
                    </div>
                    <div
                      className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]"
                      role="progressbar"
                      aria-valuenow={pct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`Sisa stok ${item.nama_produk}: ${pct}% dari batas minimum`}
                    >
                      <div
                        className="h-full rounded-full transition-[width] duration-normal"
                        style={{ width: `${pct}%`, backgroundColor: barColor }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        <section className="app-card flex min-w-0 flex-col gap-4 p-5 xl:h-[412px]">
          <div className="shrink-0">
            <h2 className="text-h3 font-bold text-ink-main">
              Insight Penjualan ({kpi.periode || 'Belum ada data'})
            </h2>

            <div className="mt-4 px-1">
              {donutSlices.length === 0 ? (
                <EmptyState title="Belum ada data penjualan" description="Catat penjualan untuk melihat insight." />
              ) : (
                <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
                  <DonutChart slices={donutSlices} />
                  <div className="w-full min-w-0 flex-1 space-y-2.5">
                    {donutSlices.map((row) => (
                      <div key={row.kategori} className="space-y-1">
                        <div className="flex items-center justify-between gap-3 text-body">
                          <span className="flex min-w-0 items-center gap-2 text-ink-secondary">
                            <span
                              aria-hidden="true"
                              className="inline-block h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: row.color }}
                            />
                            <span className="truncate">{row.kategori}</span>
                          </span>
                          <span className="shrink-0 font-semibold text-ink-main tabular-nums">
                            {row.persentase}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                          <div
                            className="h-full rounded-full transition-[width] duration-normal"
                            style={{
                              width: `${Math.max(0, Math.min(100, row.persentase))}%`,
                              backgroundColor: row.color,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {Array.isArray(insight.top_produk) && insight.top_produk.length > 0 ? (
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-4">
              <p className="text-caption font-semibold uppercase tracking-wide text-ink-secondary">
                Top 3 Produk Terlaris
              </p>
              <ol className="mt-2.5 space-y-2">
                {insight.top_produk.slice(0, 3).map((item, idx) => (
                  <li key={item.id_produk} className="flex items-center justify-between gap-3 text-body">
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/[0.08] text-[11px] font-bold text-ink-main">
                        {idx + 1}
                      </span>
                      <span className="truncate font-medium text-ink-main">{item.nama_produk}</span>
                    </span>
                    <span className="shrink-0 whitespace-nowrap text-caption font-semibold text-ink-secondary">
                      {item.total_unit} {item.satuan || 'unit'} • {rupiah(item.total_nominal)}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          ) : null}
        </section>
      </div>

      <section className="mt-6 md:app-card md:overflow-hidden">
        <div className="mb-3 flex items-center justify-between gap-2 md:mb-0 md:border-b md:border-white/[0.08] md:px-5 md:py-4">
          <h2 className="text-h3 font-bold text-ink-main">Saran Order Obat</h2>
          <Link to="/pengadaan" className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap px-2 -mx-2 text-[13px] font-semibold text-rose-400 transition-colors duration-fast hover:text-rose-300">
            Lihat Semua ({kpi.total_prioritas_pengadaan || rekomendasi.length})
            <ArrowRight size={14} strokeWidth={1.5} />
          </Link>
        </div>

        {/* Daftar kartu vertikal khusus mobile (< 768px) */}
        <div className="space-y-2.5 md:hidden">
          {rekomendasi.length === 0 ? (
            <p className="py-6 text-center text-body text-ink-muted">
              Belum ada rekomendasi. Buka menu Saran Order untuk memperbarui prediksi.
            </p>
          ) : (
            rekomendasi.map((item) => {
              const kritis = item.status_prioritas === 'kritis';
              const perlu = item.status_prioritas === 'perlu_pesan';
              return (
                <article
                  key={item.id_produk}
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
                      {item.id_produk} • {item.nama_produk}
                    </p>
                    <p className="shrink-0 whitespace-nowrap text-right text-[13px] font-bold text-ink-main">
                      +{item.rekomendasi_beli} {item.satuan}
                    </p>
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <p className="min-w-0 truncate text-caption text-ink-muted">
                      Stok: {item.stok_saat_ini} • Prediksi: {Math.round(item.prediksi_kebutuhan)} •{' '}
                      {item.nama_supplier || '-'}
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

        {/* Tabel desktop (>= 768px) — header bersih menyatu tanpa kotak keliling */}
        <div className="hidden md:block">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-white/[0.08] bg-transparent">
                <th className="table-head px-5 py-3">IDProduk</th>
                <th className="table-head px-5 py-3">Nama Produk</th>
                <th className="table-head px-5 py-3">Stok Kini</th>
                <th className="table-head px-5 py-3">Prediksi</th>
                <th className="table-head px-5 py-3">Saran Beli</th>
                <th className="table-head px-5 py-3">Supplier</th>
                <th className="table-head px-5 py-3">Prioritas</th>
              </tr>
            </thead>
            <tbody>
              {rekomendasi.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-body text-ink-muted">
                    Belum ada rekomendasi. Buka menu Saran Order untuk memperbarui prediksi.
                  </td>
                </tr>
              ) : (
                rekomendasi.map((item) => (
                  <tr key={item.id_produk} className="border-t border-white/[0.06]">
                    <td className="table-cell px-5 text-ink-muted">{item.id_produk}</td>
                    <td className="table-cell px-5 font-semibold text-ink-main">{item.nama_produk}</td>
                    <td className="table-cell px-5">
                      {item.stok_saat_ini} {item.satuan}
                    </td>
                    <td className="table-cell px-5">{Math.round(item.prediksi_kebutuhan)} {item.satuan}</td>
                    <td className="table-cell px-5 font-bold text-ink-main">
                      +{item.rekomendasi_beli} {item.satuan}
                    </td>
                    <td className="table-cell px-5">{item.nama_supplier || '-'}</td>
                    <td className="table-cell px-5">
                      <StatusDot
                        tone={
                          item.status_prioritas === 'kritis'
                            ? 'return'
                            : item.status_prioritas === 'perlu_pesan'
                              ? 'attention'
                              : 'safe'
                        }
                        label={
                          item.status_prioritas === 'kritis'
                            ? 'Tinggi'
                            : item.status_prioritas === 'perlu_pesan'
                              ? 'Sedang'
                              : 'Normal'
                        }
                        colored
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </PageLayout>
  );
}
