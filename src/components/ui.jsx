/**
 * Komponen UI bersama: Modal, SegmentedControl, Pagination, EmptyState, Toast.
 * Semua abide token docs/tokens.css dan aturan anti-teks-terpotong.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowUp, Check, ChevronDown, ChevronLeft, ChevronRight, Pencil, Search, Trash2, X } from 'lucide-react';

export function Modal({ open, title, subtitle, onClose, children, footer, width = 'max-w-[440px]' }) {
  useEffect(() => {
    if (!open) return undefined;
    const prevOverflow = document.body.style.overflow;
    const handler = (e) => {
      if (e.defaultPrevented) return;
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handler);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <button
        type="button"
        aria-label="Tutup dialog"
        className="absolute inset-0 bg-black/75"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`relative z-10 flex w-full ${width} max-h-[90vh] flex-col rounded-t-2xl border border-white/[0.1] bg-[#161D2C]/[0.94] shadow-hover backdrop-blur-sm sm:rounded-2xl`}
      >
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-white/[0.08] px-5 py-4">
          <div>
            <h2 className="text-h3 font-bold text-ink-main">{title}</h2>
            {subtitle ? <p className="mt-1 text-caption text-ink-muted">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-ink-muted transition-colors duration-fast hover:bg-white/[0.08] hover:text-ink-main"
          >
            <X size={18} strokeWidth={1.5} />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto scroll-thin px-5 py-4">{children}</div>
        {footer ? <footer className="shrink-0 border-t border-white/[0.08] px-5 py-4">{footer}</footer> : null}
      </div>
    </div>
  );
}

/**
 * Segmented control ramping (tinggi 36px) untuk filter.
 * @param {{value:string,onChange:Function,options:{value:string,label:string,count?:number|string}[]}} props
 */
export function SegmentedControl({ value, onChange, options }) {
  return (
    <div
      role="tablist"
      className="no-scrollbar flex w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-md border border-white/[0.08] bg-white/[0.04] p-1 lg:inline-flex lg:w-auto"
    >
      {options.map((opt) => {
        const aktif = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={aktif}
            onClick={() => onChange(opt.value)}
            className={`inline-flex h-pill-h shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-sm px-2.5 text-[12px] font-medium transition-colors duration-fast sm:px-3 sm:text-[13px] lg:text-body ${
              aktif
                ? 'bg-white/[0.12] text-ink-main shadow-subtle'
                : 'text-ink-muted hover:text-ink-secondary'
            }`}
          >
            {opt.label}
            {opt.count !== undefined && opt.count !== null ? (
              <span className={aktif ? 'text-ink-muted' : 'text-ink-muted/80'}>({opt.count})</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

export function Pagination({
  page,
  totalPages,
  onChange,
  info,
  pageSize,
  pageSizeOptions,
  onPageSizeChange,
  onLoadMore,
  hasMore = false,
  loadingMore = false,
  loadMoreLabel = 'Muat Lebih Banyak',
}) {
  const [jumpInput, setJumpInput] = useState(String(page || 1));

  useEffect(() => {
    setJumpInput(String(page || 1));
  }, [page]);

  if (!totalPages || totalPages <= 1) {
    if (!info && !pageSizeOptions) return null;
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
        {info ? <p className="text-caption text-ink-muted">{info}</p> : <span />}
        {pageSizeOptions && onPageSizeChange ? (
          <label className="flex items-center gap-1.5 text-caption text-ink-muted">
            <span>Tampil</span>
            <select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              aria-label="Jumlah data per halaman"
              className="rounded-md border border-white/[0.12] bg-canvas-subtle px-2 py-1 text-caption font-medium text-ink-main focus:outline-none"
            >
              {pageSizeOptions.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>
    );
  }

  const pages = [];
  const start = Math.max(1, Math.min(page - 1, totalPages - 2));
  for (let i = start; i < start + 3 && i <= totalPages; i += 1) pages.push(i);

  const submitJump = (e) => {
    e.preventDefault();
    const target = Number(jumpInput);
    if (!Number.isFinite(target)) return;
    const clamped = Math.min(totalPages, Math.max(1, Math.trunc(target)));
    setJumpInput(String(clamped));
    if (clamped !== page) onChange(clamped);
  };

  return (
    <div className="px-4 py-3">
      {/* Tampilan Mobile (< 640px): Load More jika tersedia, atau navigasi ringkas tanpa teks terpotong */}
      <div className="flex flex-col gap-2.5 sm:hidden">
        <div className="flex items-center justify-between gap-2">
          {info ? <p className="text-caption text-ink-muted">{info}</p> : <span />}
          {pageSizeOptions && onPageSizeChange ? (
            <label className="flex shrink-0 items-center gap-1 text-caption text-ink-muted">
              <span>Per hal:</span>
              <select
                value={pageSize}
                onChange={(e) => onPageSizeChange(Number(e.target.value))}
                aria-label="Jumlah data per halaman"
                className="rounded-md border border-white/[0.12] bg-canvas-subtle px-2 py-1 text-caption font-medium text-ink-main focus:outline-none"
              >
                {pageSizeOptions.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>

        {onLoadMore && hasMore ? (
          <button
            type="button"
            onClick={onLoadMore}
            disabled={loadingMore}
            className="flex min-h-[44px] w-full items-center justify-center rounded-xl border border-white/[0.14] bg-white/[0.06] px-4 text-body font-semibold text-ink-main transition-colors duration-fast hover:bg-white/[0.1] disabled:opacity-50"
          >
            {loadingMore ? 'Memuat…' : loadMoreLabel}
          </button>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onChange(Math.max(1, page - 1))}
              disabled={page <= 1}
              aria-label="Halaman sebelumnya"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-white/[0.1] bg-white/[0.04] px-3 text-body font-medium text-ink-secondary transition-colors duration-fast hover:bg-canvas-subtle disabled:opacity-40"
            >
              <ChevronLeft size={18} />
            </button>

            <form onSubmit={submitJump} className="flex items-center gap-1.5 text-caption text-ink-muted">
              <span>Hal</span>
              <input
                type="number"
                min={1}
                max={totalPages}
                value={jumpInput}
                onChange={(e) => setJumpInput(e.target.value)}
                onBlur={submitJump}
                aria-label="Lompat ke halaman"
                className="h-9 w-14 rounded-md border border-white/[0.12] bg-canvas-subtle px-1.5 text-center text-body font-semibold text-ink-main tabular-nums focus:outline-none"
              />
              <span className="tabular-nums">/ {totalPages}</span>
            </form>

            <button
              type="button"
              onClick={() => onChange(Math.min(totalPages, page + 1))}
              disabled={page >= totalPages}
              aria-label="Halaman berikutnya"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-white/[0.1] bg-white/[0.04] px-3 text-body font-medium text-ink-secondary transition-colors duration-fast hover:bg-canvas-subtle disabled:opacity-40"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        )}
      </div>

      {/* Tampilan Tablet & Desktop (>= 640px) */}
      <div className="hidden items-center justify-between gap-3 sm:flex">
        <div className="flex items-center gap-3">
          {info ? <p className="text-caption text-ink-muted">{info}</p> : null}
          {pageSizeOptions && onPageSizeChange ? (
            <label className="flex items-center gap-1.5 text-caption text-ink-muted">
              <span>• Tampil</span>
              <select
                value={pageSize}
                onChange={(e) => onPageSizeChange(Number(e.target.value))}
                aria-label="Jumlah data per halaman"
                className="rounded-md border border-white/[0.12] bg-canvas-subtle px-2 py-1 text-caption font-medium text-ink-main focus:outline-none"
              >
                {pageSizeOptions.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>

        {onLoadMore && hasMore ? (
          <button
            type="button"
            onClick={onLoadMore}
            disabled={loadingMore}
            className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-white/[0.14] bg-white/[0.06] px-5 text-body font-semibold text-ink-main transition-colors duration-fast hover:bg-white/[0.1] disabled:opacity-50"
          >
            {loadingMore ? 'Memuat…' : loadMoreLabel}
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onChange(Math.max(1, page - 1))}
              disabled={page <= 1}
              aria-label="Halaman sebelumnya"
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-white/[0.1] bg-white/[0.04] px-2.5 text-body font-medium text-ink-secondary transition-colors duration-fast hover:bg-canvas-subtle disabled:opacity-40"
            >
              <ChevronLeft size={18} />
            </button>

            <form onSubmit={submitJump} className="flex items-center gap-1.5 text-caption text-ink-muted">
              <span>Hal</span>
              <input
                type="number"
                min={1}
                max={totalPages}
                value={jumpInput}
                onChange={(e) => setJumpInput(e.target.value)}
                onBlur={submitJump}
                aria-label="Lompat ke halaman"
                className="h-9 w-14 rounded-md border border-white/[0.12] bg-canvas-subtle px-1.5 text-center text-caption font-semibold text-ink-main tabular-nums focus:outline-none"
              />
              <span className="tabular-nums">/ {totalPages}</span>
            </form>

            <button
              type="button"
              onClick={() => onChange(Math.min(totalPages, page + 1))}
              disabled={page >= totalPages}
              aria-label="Halaman berikutnya"
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-white/[0.1] bg-white/[0.04] px-2.5 text-body font-medium text-ink-secondary transition-colors duration-fast hover:bg-canvas-subtle disabled:opacity-40"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Sentinel infinite scroll berbasis IntersectionObserver agar daftar panjang
 * termuat otomatis saat di-scroll di HP maupun desktop.
 */
export function InfiniteScrollSentinel({
  hasMore,
  loadingMore = false,
  onLoadMore,
  total = 0,
  shownCount = 0,
  itemLabel = 'data',
}) {
  const sentinelRef = useRef(null);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore || loadingMore || !onLoadMore) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          onLoadMore();
        }
      },
      { rootMargin: '260px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, loadingMore, onLoadMore]);

  if (shownCount === 0 && !loadingMore) return null;

  return (
    <div
      ref={sentinelRef}
      className="flex items-center justify-center border-t border-white/[0.08] px-4 py-4 text-caption text-ink-muted"
    >
      {loadingMore ? (
        <span>Memuat {itemLabel} berikutnya…</span>
      ) : hasMore ? (
        <button
          type="button"
          onClick={onLoadMore}
          className="rounded-lg px-3 py-1.5 font-medium text-ink-secondary hover:bg-white/[0.06] hover:text-ink-main"
        >
          Scroll untuk muat otomatis • atau ketuk di sini
        </button>
      ) : (
        <span className="tabular-nums">
          Semua {total || shownCount} {itemLabel} telah ditampilkan.
        </span>
      )}
    </div>
  );
}

/**
 * Kontrol cari & kembali ke atas di zona jempol (bawah layar) khusus mobile (< 640px)
 * agar pengguna bisa mencari dengan satu jari tanpa menjangkau bagian atas layar.
 */
export function QuickSearchDock({
  anchorRef,
  open: controlledOpen,
  onOpenChange,
  query,
  onQueryChange,
  placeholder = 'Cari…',
  filterValue,
  onFilterChange,
  filterOptions = [],
  filterLabel = 'Filter',
  buttonLabel = 'Cari',
}) {
  const [topOutOfView, setTopOutOfView] = useState(false);
  const [internalOpen, setInternalOpen] = useState(false);
  const inputRef = useRef(null);

  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setOpen = (next) => {
    if (controlledOpen === undefined) setInternalOpen(next);
    if (onOpenChange) onOpenChange(next);
  };

  useEffect(() => {
    const target = anchorRef?.current;
    if (!target) {
      const onScroll = () => setTopOutOfView(window.scrollY > 220);
      onScroll();
      window.addEventListener('scroll', onScroll, { passive: true });
      return () => window.removeEventListener('scroll', onScroll);
    }
    const observer = new IntersectionObserver(
      (entries) => {
        setTopOutOfView(!entries[0]?.isIntersecting);
      },
      { threshold: 0.05 }
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [anchorRef]);

  useEffect(() => {
    if (open) {
      window.setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  if (!topOutOfView && !open) return null;

  const hasActiveFilter = Boolean(query || filterValue);

  return (
    <div className="sm:hidden">
      {open ? (
        <div className="fixed inset-x-3 bottom-[78px] z-50 rounded-2xl border border-white/[0.15] bg-[#0F172A] p-3 shadow-hover">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-caption font-semibold text-ink-main">{buttonLabel}</span>
            <div className="flex items-center gap-2">
              {hasActiveFilter ? (
                <button
                  type="button"
                  onClick={() => {
                    onQueryChange('');
                    if (onFilterChange) onFilterChange('');
                  }}
                  className="text-caption font-medium text-sky-400 hover:underline"
                >
                  Reset
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Tutup pencarian"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.06] text-ink-secondary hover:text-ink-main"
              >
                <X size={16} />
              </button>
            </div>
          </div>
          <div className="space-y-2">
            <div className="relative">
              <Search
                size={16}
                strokeWidth={1.5}
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted"
              />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => onQueryChange(e.target.value)}
                placeholder={placeholder}
                aria-label={buttonLabel}
                className="form-input h-11 pl-9"
              />
            </div>
            {filterOptions.length > 0 && onFilterChange ? (
              <div className="relative">
                <select
                  value={filterValue}
                  onChange={(e) => onFilterChange(e.target.value)}
                  aria-label={filterLabel}
                  className="form-select h-11 appearance-none pr-9 font-medium"
                >
                  {filterOptions.map((opt) => (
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
            ) : null}
          </div>
        </div>
      ) : (
        <div className="fixed bottom-[78px] left-4 z-30 inline-flex items-center rounded-full border border-white/[0.15] bg-[#0F172A] p-1 shadow-hover">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-caption font-semibold text-ink-main transition-colors hover:bg-white/[0.08]"
          >
            <Search size={14} strokeWidth={2} className={hasActiveFilter ? 'text-sky-400' : 'text-ink-secondary'} />
            <span>{query ? `"${query.slice(0, 10)}${query.length > 10 ? '…' : ''}"` : buttonLabel}</span>
          </button>
          <span className="mx-0.5 h-5 w-px bg-white/[0.12]" aria-hidden="true" />
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-label="Kembali ke atas"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ink-secondary transition-colors hover:bg-white/[0.08] hover:text-ink-main"
          >
            <ArrowUp size={15} strokeWidth={2} />
          </button>
        </div>
      )}
    </div>
  );
}

export function EmptyState({ title, description, icon: Icon }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
      {Icon ? <Icon size={22} strokeWidth={1.5} className="text-ink-muted" /> : null}
      <p className="text-body font-semibold text-ink-secondary">{title}</p>
      {description ? <p className="max-w-sm text-caption text-ink-muted">{description}</p> : null}
    </div>
  );
}

export function Toast({ toast, onClose }) {
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(onClose, 4200);
    return () => clearTimeout(timer);
  }, [toast, onClose]);

  if (!toast) return null;
  const tone =
    toast.tone === 'error'
      ? 'border-rose-400/40 bg-rose-500/20 text-rose-200'
      : toast.tone === 'info'
        ? 'border-white/[0.12] bg-[#161D2C]/95 text-ink-secondary'
        : 'border-emerald-400/40 bg-emerald-500/20 text-emerald-200';

  return (
    <div
      role="status"
      className={`fixed bottom-20 left-1/2 z-50 w-[calc(100%-32px)] max-w-sm -translate-x-1/2 rounded-lg border px-4 py-3 text-body shadow-hover sm:bottom-6 sm:left-auto sm:right-6 sm:translate-x-0 ${tone}`}
    >
      {toast.message}
    </div>
  );
}

export function Field({ label, hint, error, required, htmlFor, children }) {
  const LabelTag = htmlFor ? 'label' : 'span';
  return (
    <div className="block">
      <LabelTag htmlFor={htmlFor} className="form-label">
        {label}
        {required ? <span className="text-brand-crimson"> *</span> : null}
      </LabelTag>
      {children}
      {hint && !error ? <span className="mt-1 block text-caption text-ink-muted">{hint}</span> : null}
      {error ? <span className="mt-1 block text-caption text-brand-crimson">{error}</span> : null}
    </div>
  );
}

/**
 * Sepasang tombol ikon Edit & Hapus (32x32px, rounded-lg) dengan tooltip
 * dan animasi hover + klik responsif sebelum membuka modal aksi.
 */
export function TableActionButtons({
  onEdit,
  onDelete,
  editLabel = 'Edit',
  deleteLabel = 'Hapus',
}) {
  const [pressed, setPressed] = useState(null);
  const timerRef = useRef(null);

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  const triggerAction = (kind, callback) => {
    if (!callback) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    setPressed(kind);
    timerRef.current = setTimeout(() => {
      setPressed(null);
      callback();
    }, 150);
  };

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => triggerAction('edit', onEdit)}
        title={editLabel}
        aria-label={editLabel}
        className="group relative flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.05] text-slate-300 transition-all duration-200 hover:scale-105 hover:border-sky-400/35 hover:bg-sky-500/15 hover:text-sky-300 active:scale-90"
      >
        {pressed === 'edit' ? (
          <span
            aria-hidden="true"
            className="animate-action-ripple pointer-events-none absolute inset-0 rounded-lg border border-sky-400/70 bg-sky-400/20"
          />
        ) : null}
        <Pencil
          size={15}
          strokeWidth={1.6}
          className={`transition-transform duration-200 group-hover:-rotate-12 group-hover:scale-110 ${
            pressed === 'edit' ? 'animate-icon-pop' : ''
          }`}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-8 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-md border border-white/10 bg-[#0F172A]/95 px-2 py-0.5 text-[11px] font-medium text-ink-main opacity-0 shadow-subtle transition-all duration-150 group-hover:-translate-y-0.5 group-hover:opacity-100 group-focus-visible:opacity-100"
        >
          {editLabel}
        </span>
      </button>

      <button
        type="button"
        onClick={() => triggerAction('delete', onDelete)}
        title={deleteLabel}
        aria-label={deleteLabel}
        className="group relative flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.05] text-slate-300 transition-all duration-200 hover:scale-105 hover:border-rose-400/35 hover:bg-rose-500/15 hover:text-rose-400 active:scale-90"
      >
        {pressed === 'delete' ? (
          <span
            aria-hidden="true"
            className="animate-action-ripple pointer-events-none absolute inset-0 rounded-lg border border-rose-400/70 bg-rose-400/20"
          />
        ) : null}
        <Trash2
          size={15}
          strokeWidth={1.6}
          className={`transition-transform duration-200 group-hover:scale-110 group-hover:animate-trash-wiggle ${
            pressed === 'delete' ? 'animate-trash-wiggle scale-90' : ''
          }`}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-8 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-md border border-white/10 bg-[#0F172A]/95 px-2 py-0.5 text-[11px] font-medium text-ink-main opacity-0 shadow-subtle transition-all duration-150 group-hover:-translate-y-0.5 group-hover:opacity-100 group-focus-visible:opacity-100"
        >
          {deleteLabel}
        </span>
      </button>
    </div>
  );
}

/**
 * Dropdown dengan kotak pencarian (searchable dropdown) menggunakan portal
 * agar tidak terpotong oleh overflow container seperti Modal.
 */
export function SearchableSelect({
  value,
  onChange,
  options = [],
  placeholder = 'Pilih opsi',
  searchPlaceholder = 'Cari…',
  emptyText = 'Tidak ada hasil',
  disabled = false,
  className = '',
  'data-guide': dataGuide,
  'data-guide-target': dataGuideTarget,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [menuStyle, setMenuStyle] = useState(null);
  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const dropdownRef = useRef(null);
  const searchInputRef = useRef(null);
  const guideTarget = dataGuideTarget || dataGuide;

  const selected = useMemo(
    () => options.find((opt) => String(opt.value) === String(value)),
    [options, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => {
      const label = String(opt.label || '').toLowerCase();
      const val = String(opt.value || '').toLowerCase();
      const sub = String(opt.sublabel || '').toLowerCase();
      return label.includes(q) || val.includes(q) || sub.includes(q);
    });
  }, [options, query]);

  const closeDropdown = useCallback((restoreFocus = false) => {
    setOpen(false);
    setMenuStyle(null);
    if (restoreFocus) {
      triggerRef.current?.focus({ preventScroll: true });
    }
  }, []);

  const selectOption = useCallback(
    (nextValue) => {
      onChange(nextValue);
      containerRef.current?.dispatchEvent(
        new CustomEvent('guide:option-selected', {
          bubbles: true,
          detail: { value: nextValue },
        })
      );
      closeDropdown(true);
    },
    [onChange, closeDropdown]
  );

  const updatePosition = useCallback(() => {
    const triggerEl = triggerRef.current;
    if (!triggerEl) return;
    const rect = triggerEl.getBoundingClientRect();
    const viewportH = window.innerHeight;
    const viewportW = window.innerWidth;
    const gap = 6;
    const margin = 8;
    const searchBarHeight = 53;
    const desiredListMax = 224;
    const minListMax = 84;

    const spaceBelow = viewportH - rect.bottom - gap - margin;
    const spaceAbove = rect.top - gap - margin;
    const openUpward = spaceBelow < searchBarHeight + minListMax && spaceAbove > spaceBelow;
    const availableSpace = openUpward ? spaceAbove : spaceBelow;
    const listMaxHeight = Math.max(
      minListMax,
      Math.min(desiredListMax, Math.floor(availableSpace - searchBarHeight))
    );

    const width = Math.min(rect.width, viewportW - margin * 2);
    const left = Math.max(margin, Math.min(rect.left, viewportW - width - margin));

    setMenuStyle({
      position: 'fixed',
      left: `${Math.round(left)}px`,
      width: `${Math.round(width)}px`,
      zIndex: 70,
      listMaxHeight,
      ...(openUpward
        ? { bottom: `${Math.round(viewportH - rect.top + gap)}px` }
        : { top: `${Math.round(rect.bottom + gap)}px` }),
    });
  }, []);

  useEffect(() => {
    if (disabled && open) {
      closeDropdown(false);
    }
  }, [disabled, open, closeDropdown]);

  useEffect(() => {
    if (!open) return undefined;
    setQuery('');
    updatePosition();

    const handleOutside = (e) => {
      if (
        e.target instanceof Node &&
        (containerRef.current?.contains(e.target) || dropdownRef.current?.contains(e.target))
      ) {
        return;
      }
      closeDropdown(false);
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeDropdown(true);
      }
    };
    const handleScroll = (e) => {
      if (e.target instanceof Node && dropdownRef.current?.contains(e.target)) return;
      updatePosition();
    };

    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc, true);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', handleScroll, true);

    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc, true);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [open, updatePosition, closeDropdown]);

  const isPositioned = Boolean(menuStyle);
  useEffect(() => {
    if (!open || !isPositioned) return undefined;
    const timer = setTimeout(() => {
      searchInputRef.current?.focus({ preventScroll: true });
    }, 10);
    return () => clearTimeout(timer);
  }, [open, isPositioned]);

  const { listMaxHeight, ...panelStyle } = menuStyle || {};

  const dropdownPanel =
    open && menuStyle && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={dropdownRef}
            style={panelStyle}
            className="overflow-hidden rounded-lg border border-white/[0.14] bg-[#0F172A] shadow-hover"
          >
            <div className="relative border-b border-white/[0.08] p-2">
              <Search
                size={14}
                strokeWidth={1.5}
                aria-hidden="true"
                className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted"
              />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    e.stopPropagation();
                    if (filtered.length === 1) {
                      selectOption(filtered[0].value);
                    }
                  }
                }}
                placeholder={searchPlaceholder}
                className="h-9 w-full rounded-md border border-white/[0.1] bg-[#161D2C] pl-8 pr-7 text-[13px] text-ink-main placeholder:text-ink-muted/70 focus:border-brand focus:outline-none"
              />
              {query ? (
                <button
                  type="button"
                  aria-label="Hapus pencarian"
                  onClick={() => {
                    setQuery('');
                    searchInputRef.current?.focus({ preventScroll: true });
                  }}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink-main"
                >
                  <X size={13} strokeWidth={1.5} />
                </button>
              ) : null}
            </div>

            <ul
              role="listbox"
              style={{ maxHeight: listMaxHeight }}
              className="scroll-thin overflow-y-auto py-1"
            >
              {filtered.length === 0 ? (
                <li className="px-3 py-2.5 text-center text-caption text-ink-muted">{emptyText}</li>
              ) : (
                filtered.map((opt) => {
                  const isSelected = String(opt.value) === String(value);
                  return (
                    <li key={String(opt.value)} role="presentation">
                      <button
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => selectOption(opt.value)}
                        className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[13px] transition-colors ${
                          isSelected
                            ? 'bg-brand/20 font-semibold text-ink-main'
                            : 'text-ink-secondary hover:bg-white/[0.06] hover:text-ink-main'
                        }`}
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate">{opt.label}</span>
                          {opt.sublabel ? (
                            <span className="mt-0.5 block truncate text-[11px] font-normal text-ink-muted">
                              {opt.sublabel}
                            </span>
                          ) : null}
                        </span>
                        {isSelected ? (
                          <Check size={14} strokeWidth={2} className="shrink-0 text-rose-400" />
                        ) : null}
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </div>,
          document.body
        )
      : null;

  return (
    <div
      ref={containerRef}
      data-guide-target={guideTarget || undefined}
      data-guide-control={guideTarget ? 'searchable-select' : undefined}
      data-has-value={selected ? 'true' : 'false'}
      className={`relative ${className}`}
    >
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          if (disabled) return;
          if (open) {
            closeDropdown(false);
          } else {
            setOpen(true);
          }
        }}
        className="form-select flex items-center justify-between gap-2 text-left disabled:cursor-not-allowed disabled:opacity-60"
      >
        <span className={`min-w-0 flex-1 truncate ${selected ? 'text-ink-main' : 'text-ink-muted/70'}`}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          size={16}
          strokeWidth={1.5}
          aria-hidden="true"
          className={`shrink-0 text-ink-muted transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {dropdownPanel}
    </div>
  );
}