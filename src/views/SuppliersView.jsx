/**
 * Data Supplier / PBF - CRUD. Sesuai design/spec/supplier.md.
 */

import { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { api } from '../api/client.js';
import PageLayout from '../components/PageLayout.jsx';
import StatusDot from '../components/StatusDot.jsx';
import { EmptyState, Field, Modal, TableActionButtons, Toast } from '../components/ui.jsx';

const FORM_KOSONG = { nama_supplier: '', kontak: '', alamat: '', lead_time_hari: '3' };

export default function SuppliersView() {
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({ total: 0, rata_rata_lead_time: 0, total_pengiriman: 0 });
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState(FORM_KOSONG);
  const [formError, setFormError] = useState('');
  const [toast, setToast] = useState(null);
  const [loading, setLoading] = useState(true);

  const muat = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/suppliers');
      setRows(res.data);
      setMeta(res.meta);
    } catch (err) {
      setToast({ tone: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    muat();
  }, [muat]);

  const simpan = async (event) => {
    event.preventDefault();
    setFormError('');
    const payload = {
      nama_supplier: form.nama_supplier.trim(),
      kontak: form.kontak.trim(),
      alamat: form.alamat.trim(),
      lead_time_hari: Number(form.lead_time_hari || 0),
    };
    try {
      if (modal === 'tambah') {
        await api.post('/suppliers', payload);
        setToast({ tone: 'success', message: 'Supplier berhasil ditambahkan.' });
      } else {
        await api.put(`/suppliers/${form.id}`, payload);
        setToast({ tone: 'success', message: 'Supplier berhasil diperbarui.' });
      }
      setModal(null);
      muat();
    } catch (err) {
      setFormError(err.message);
    }
  };

  const hapus = async () => {
    try {
      await api.del(`/suppliers/${form.id}`);
      setToast({ tone: 'success', message: 'Supplier berhasil dihapus.' });
      setModal(null);
      muat();
    } catch (err) {
      setToast({ tone: 'error', message: err.message });
    }
  };

  return (
    <PageLayout
      title="Data Supplier / Pemasok"
      subtitle="Master pemasok resmi Apotek Afhiat Farma"
      actions={
        <button
          type="button"
          onClick={() => {
            setForm(FORM_KOSONG);
            setFormError('');
            setModal('tambah');
          }}
          className="btn-primary"
        >
          <Plus size={16} strokeWidth={1.5} />
          Tambah Supplier
        </button>
      }
    >
      <div className="rounded-[20px] border border-white/[0.11] bg-canvas-surface/[0.55] shadow-card backdrop-blur-md">
        <div className="grid grid-cols-3 divide-x divide-white/[0.08]">
          <div className="px-2.5 py-3 sm:px-5 sm:py-4">
            <p className="text-[11px] leading-tight text-ink-muted sm:text-caption">Supplier PBF</p>
            <p className="mt-1 text-lg font-bold leading-6 text-ink-main sm:mt-1.5 sm:text-2xl sm:leading-8 tabular-nums">
              {meta.total}
            </p>
            <p className="mt-0.5 truncate text-[10px] leading-tight text-ink-muted sm:mt-1 sm:text-caption">
              Pemasok aktif
            </p>
          </div>
          <div className="px-2.5 py-3 sm:px-5 sm:py-4">
            <p className="text-[11px] leading-tight text-ink-muted sm:text-caption">Lead Time</p>
            <p className="mt-1 text-lg font-bold leading-6 text-ink-main sm:mt-1.5 sm:text-2xl sm:leading-8 tabular-nums">
              {String(meta.rata_rata_lead_time).replace('.', ',')}{' '}
              <span className="text-xs font-semibold text-ink-secondary sm:text-base">Hari</span>
            </p>
            <p className="mt-0.5 truncate text-[10px] leading-tight text-ink-muted sm:mt-1 sm:text-caption">
              Rata-rata kerja
            </p>
          </div>
          <div className="px-2.5 py-3 sm:px-5 sm:py-4">
            <p className="text-[11px] leading-tight text-ink-muted sm:text-caption">Pengiriman</p>
            <p className="mt-1 text-lg font-bold leading-6 text-ink-main sm:mt-1.5 sm:text-2xl sm:leading-8 tabular-nums">
              {meta.total_pengiriman}
            </p>
            <p className="mt-0.5 truncate text-[10px] leading-tight text-ink-muted sm:mt-1 sm:text-caption">
              Stok masuk
            </p>
          </div>
        </div>
      </div>

      {rows.length > 0 ? (
        <section className="mt-4 rounded-[20px] border border-white/[0.11] bg-canvas-surface/[0.55] p-4 shadow-card backdrop-blur-md sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-h3 font-bold text-ink-main">Distribusi Pengiriman per Supplier PBF</h2>
              <p className="mt-0.5 text-caption text-ink-muted">
                Jumlah stok masuk tercatat dan estimasi lead time tiap pemasok
              </p>
            </div>
            <span className="rounded-full border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-3 py-1 text-caption font-semibold text-[#7DD3FC] tabular-nums">
              {meta.total_pengiriman} pengiriman
            </span>
          </div>

          {(() => {
            // Hanya tampilkan supplier teratas yang punya pengiriman (maks. 8 batang)
            // supaya label tidak bertumpuk saat jumlah supplier banyak.
            const MAKS_BATANG = 8;
            const urut = [...rows].sort(
              (a, b) => Number(b.jumlah_pengiriman || 0) - Number(a.jumlah_pengiriman || 0)
            );
            const aktif = urut.filter((r) => Number(r.jumlah_pengiriman || 0) > 0);
            const sorted = (aktif.length > 0 ? aktif : urut).slice(0, MAKS_BATANG);
            const tersembunyi = rows.length - sorted.length;
            const potongNama = (nama) => {
              const bersih = String(nama || '').replace(/^(PT|CV|UD)\.?\s+/i, '').trim();
              return bersih.length > 12 ? `${bersih.slice(0, 11)}…` : bersih;
            };
            const rawMax = Math.max(...sorted.map((r) => Number(r.jumlah_pengiriman || 0)), 4);
            const step = rawMax <= 8 ? 2 : Math.ceil(rawMax / 4);
            const yMax = Math.max(step * 4, rawMax);
            const yTicks = [0, 1, 2, 3, 4].map((i) => i * step);

            const w = 760;
            const h = 228;
            const padLeft = 36;
            const padRight = 20;
            const padTop = 34;
            const padBottom = 46;
            const plotW = w - padLeft - padRight;
            const plotBottom = h - padBottom;
            const plotH = plotBottom - padTop;
            const colW = plotW / sorted.length;
            const barW = Math.min(46, colW * 0.44);

            return (
              <div className="mt-3 w-full">
                <svg
                  viewBox={`0 0 ${w} ${h}`}
                  className="h-auto w-full select-none overflow-visible"
                  role="img"
                  aria-label="Grafik batang tegak jumlah pengiriman per supplier PBF"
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
                          stroke="rgba(255, 255, 255, 0.07)"
                          strokeWidth="1"
                        />
                        <text
                          x={padLeft - 8}
                          y={ty + 4}
                          textAnchor="end"
                          fill="#94A3B8"
                          fontSize="11"
                          style={{ fontVariantNumeric: 'tabular-nums' }}
                        >
                          {tick}
                        </text>
                      </g>
                    );
                  })}

                  {sorted.map((row, idx) => {
                    const count = Number(row.jumlah_pengiriman || 0);
                    const barH = count > 0 ? Math.max(6, (count / yMax) * plotH) : 2;
                    const cx = padLeft + colW * (idx + 0.5);
                    const bx = cx - barW / 2;
                    const by = plotBottom - barH;
                    const shortLabel = potongNama(row.nama_supplier);

                    return (
                      <g key={row.id} className="group">
                        <title>
                          {`${row.nama_supplier}: ${count} pengiriman (Lead time ${row.lead_time_hari} hari)`}
                        </title>
                        <rect
                          x={bx}
                          y={by}
                          width={barW}
                          height={barH}
                          rx="6"
                          fill="#38BDF8"
                          fillOpacity={idx === 0 ? '0.96' : '0.82'}
                          className="transition-opacity duration-150 group-hover:fill-opacity-100"
                        />
                        <text
                          x={cx}
                          y={by - 7}
                          textAnchor="middle"
                          fill="#F8FAFC"
                          fontSize="12"
                          fontWeight="700"
                          style={{ fontVariantNumeric: 'tabular-nums' }}
                        >
                          {count}
                        </text>
                        <text
                          x={cx}
                          y={plotBottom + 18}
                          textAnchor="middle"
                          fill="#CBD5E1"
                          fontSize="11.5"
                          fontWeight="500"
                        >
                          {shortLabel}
                        </text>
                        <text
                          x={cx}
                          y={plotBottom + 33}
                          textAnchor="middle"
                          fill="#94A3B8"
                          fontSize="10"
                          style={{ fontVariantNumeric: 'tabular-nums' }}
                        >
                          {row.lead_time_hari} hr
                        </text>
                      </g>
                    );
                  })}
                </svg>
                {tersembunyi > 0 ? (
                  <p className="mt-2 text-caption text-ink-muted">
                    {aktif.length > 0
                      ? `+${tersembunyi} supplier lain belum memiliki pengiriman tercatat (lihat tabel di bawah).`
                      : `+${tersembunyi} supplier lain tidak ditampilkan (lihat tabel di bawah).`}
                  </p>
                ) : null}
              </div>
            );
          })()}
        </section>
      ) : null}

      <div className="mt-4 md:mt-5 md:app-card md:overflow-hidden" data-guide-target="supplier-tabel">
        {/* Daftar kartu vertikal khusus mobile (< 768px) */}
        <div className="space-y-2.5 md:hidden">
          {loading ? (
            <p className="py-6 text-center text-body text-ink-muted">Memuat data supplier…</p>
          ) : rows.length === 0 ? (
            <EmptyState
              title="Belum ada supplier"
              description="Tambahkan pemasok melalui tombol Tambah Supplier."
            />
          ) : (
            rows.map((row) => (
              <article
                key={row.id}
                className="app-card px-3.5 py-3"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <p className="min-w-0 truncate text-body font-semibold text-ink-main">
                    {row.nama_supplier}
                  </p>
                  <p className="shrink-0 whitespace-nowrap text-right text-[13px] font-semibold text-ink-main">
                    Lead Time: {row.lead_time_hari}H
                  </p>
                </div>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <p className="min-w-0 truncate text-caption text-ink-muted">
                    {row.kontak || '-'} • {row.jumlah_pengiriman} kirim
                  </p>
                  <div className="shrink-0">
                    <TableActionButtons
                      editLabel={`Edit ${row.nama_supplier}`}
                      deleteLabel={`Hapus ${row.nama_supplier}`}
                      onEdit={() => {
                        setForm({
                          id: row.id,
                          nama_supplier: row.nama_supplier,
                          kontak: row.kontak || '',
                          alamat: row.alamat || '',
                          lead_time_hari: String(row.lead_time_hari),
                        });
                        setFormError('');
                        setModal('edit');
                      }}
                      onDelete={() => {
                        setForm(row);
                        setModal('hapus');
                      }}
                    />
                  </div>
                </div>
              </article>
            ))
          )}
        </div>

        {/* Tabel desktop (>= 768px) — muat pas tanpa scrollbar horizontal di 1280px */}
        <div className="hidden md:block">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-white/[0.08] bg-transparent">
                <th className="table-head py-2.5 pl-4 pr-2">ID</th>
                <th className="table-head px-2.5 py-2.5">Nama Supplier</th>
                <th className="table-head px-2.5 py-2.5">Kontak PIC</th>
                <th className="table-head px-2.5 py-2.5">Alamat</th>
                <th className="table-head whitespace-nowrap px-2.5 py-2.5">Lead Time</th>
                <th className="table-head whitespace-nowrap px-2.5 py-2.5">Pengiriman</th>
                <th className="table-head whitespace-nowrap px-2.5 py-2.5">Status</th>
                <th className="table-head whitespace-nowrap py-2.5 pl-2.5 pr-4">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-body text-ink-muted">
                    Memuat data supplier…
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <EmptyState
                      title="Belum ada supplier"
                      description="Tambahkan pemasok melalui tombol Tambah Supplier."
                    />
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id} className="border-t border-white/[0.06]">
                    <td className="table-cell py-3 pl-4 pr-2 text-[13px] text-ink-muted">{row.id}</td>
                    <td className="table-cell px-2.5 py-3 text-[13px] font-semibold text-ink-main">
                      {row.nama_supplier}
                    </td>
                    <td className="table-cell whitespace-nowrap px-2.5 py-3 text-[13px]">{row.kontak || '-'}</td>
                    <td className="table-cell px-2.5 py-3 text-[13px]">{row.alamat || '-'}</td>
                    <td className="table-cell whitespace-nowrap px-2.5 py-3 text-[13px]">
                      {row.lead_time_hari} hari
                    </td>
                    <td className="table-cell whitespace-nowrap px-2.5 py-3 text-[13px]">
                      {row.jumlah_pengiriman}
                    </td>
                    <td className="table-cell whitespace-nowrap px-2.5 py-3 text-[13px]">
                      <StatusDot tone="safe" label="Aktif" />
                    </td>
                    <td className="table-cell whitespace-nowrap py-2.5 pl-2.5 pr-4">
                      <TableActionButtons
                        editLabel={`Edit ${row.nama_supplier}`}
                        deleteLabel={`Hapus ${row.nama_supplier}`}
                        onEdit={() => {
                          setForm({
                            id: row.id,
                            nama_supplier: row.nama_supplier,
                            kontak: row.kontak || '',
                            alamat: row.alamat || '',
                            lead_time_hari: String(row.lead_time_hari),
                          });
                          setFormError('');
                          setModal('edit');
                        }}
                        onDelete={() => {
                          setForm(row);
                          setModal('hapus');
                        }}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={modal === 'tambah' || modal === 'edit'}
        title={modal === 'tambah' ? 'Tambah Supplier' : `Edit ${form.nama_supplier}`}
        subtitle="Nama supplier harus unik."
        onClose={() => setModal(null)}
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" className="btn-secondary" onClick={() => setModal(null)}>
              Batal
            </button>
            <button type="submit" form="form-supplier" className="btn-primary">
              Simpan Supplier
            </button>
          </div>
        }
      >
        <form id="form-supplier" onSubmit={simpan} className="space-y-4" noValidate>
          <Field label="Nama Supplier" required>
            <input
              value={form.nama_supplier}
              onChange={(e) => setForm({ ...form, nama_supplier: e.target.value })}
              className="form-input"
              placeholder="PT. IBS"
              required
            />
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Kontak PIC">
              <input
                value={form.kontak}
                onChange={(e) => setForm({ ...form, kontak: e.target.value })}
                className="form-input"
                placeholder="021-5550101"
              />
            </Field>
            <Field label="Lead Time (hari)" required>
              <input
                type="number"
                min="0"
                step="1"
                value={form.lead_time_hari}
                onChange={(e) => setForm({ ...form, lead_time_hari: e.target.value })}
                className="form-input"
                required
              />
            </Field>
          </div>
          <Field label="Alamat">
            <input
              value={form.alamat}
              onChange={(e) => setForm({ ...form, alamat: e.target.value })}
              className="form-input"
              placeholder="Gudang PBF Zona Barat"
            />
          </Field>
          {formError ? (
            <p role="alert" className="text-body text-rose-400">
              {formError}
            </p>
          ) : null}
        </form>
      </Modal>

      <Modal
        open={modal === 'hapus'}
        title="Hapus Supplier"
        subtitle="Tindakan ini tidak dapat dibatalkan."
        onClose={() => setModal(null)}
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" className="btn-secondary" onClick={() => setModal(null)}>
              Batal
            </button>
            <button type="button" onClick={hapus} className="btn-primary">
              Hapus Supplier
            </button>
          </div>
        }
      >
        <p className="text-body text-ink-secondary">
          Hapus supplier <span className="font-semibold text-ink-main">{form.nama_supplier}</span>?
        </p>
      </Modal>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </PageLayout>
  );
}
