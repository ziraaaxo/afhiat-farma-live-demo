/**
 * Navigasi utama: Floating Glass Sidebar desktop (mengambang 16px, sudut 20px,
 * kapsul aktif crimson #DC2626 tanpa cekungan) dan dock kaca buram mobile.
 * Ikon: SVG garis monokrom lucide-react (tanpa emoji).
 */

import { NavLink, useLocation } from 'react-router-dom';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  History,
  LayoutDashboard,
  LogOut,
  Package,
  PanelLeftClose,
  Sparkles,
  Truck,
} from 'lucide-react';

export const MENU_GROUPS = [
  {
    heading: 'UTAMA',
    items: [
      { to: '/dasbor', label: 'Dasbor Utama', icon: LayoutDashboard },
      { to: '/produk', label: 'Data Produk', icon: Package },
    ],
  },
  {
    heading: 'STOK & GUDANG',
    items: [
      { to: '/stok-masuk', label: 'Stok Masuk', icon: ArrowDownToLine },
      { to: '/stok-keluar', label: 'Stok Keluar', icon: ArrowUpFromLine },
      { to: '/riwayat', label: 'Riwayat Stok', icon: History },
    ],
  },
  {
    heading: 'ANALISIS & MITRA',
    items: [
      { to: '/pengadaan', label: 'Saran Order', icon: Sparkles },
      { to: '/supplier', label: 'Data Supplier', icon: Truck },
    ],
  },
];

export const MENU_ITEMS = MENU_GROUPS.flatMap((group) => group.items);

export const MOBILE_DOCK_ITEMS = [
  { to: '/dasbor', label: 'Dasbor', icon: LayoutDashboard },
  { to: '/produk', label: 'Produk', icon: Package },
  { to: '/stok-masuk', label: 'Masuk', icon: ArrowDownToLine },
  { to: '/stok-keluar', label: 'Keluar', icon: ArrowUpFromLine },
  { to: '/riwayat', label: 'Riwayat', icon: History },
  { to: '/pengadaan', label: 'Order', icon: Sparkles },
  { to: '/supplier', label: 'Supplier', icon: Truck },
];

function inisial(nama) {
  if (!nama) return '??';
  return nama
    .replace(/^apt\.\s*/i, '')
    .split(/\s+/)
    .slice(0, 2)
    .map((bagian) => bagian.charAt(0).toUpperCase())
    .join('');
}

export default function Sidebar({ user, onLogout, collapsed = false, onToggleCollapse }) {
  const lokasi = useLocation();

  return (
    <>
      {/* Desktop: Floating Glass Sidebar (expanded 248px <-> collapsed 68px, margin 16px, radius 20px) */}
      <aside
        className={`fixed bottom-4 left-4 top-4 z-30 hidden transition-[width] duration-normal lg:block ${
          collapsed ? 'w-[68px]' : 'w-[248px]'
        }`}
      >
        <div
          className={`flex h-full flex-col rounded-[20px] border border-white/[0.12] bg-canvas-sidebar/[0.58] py-5 shadow-card backdrop-blur-xl ${
            collapsed ? 'items-center px-2.5' : 'px-3.5'
          }`}
        >
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Perbesar sidebar' : 'Perkecil sidebar'}
            aria-expanded={!collapsed}
            title={collapsed ? 'Perbesar sidebar' : 'Perkecil sidebar'}
            className={`flex min-h-[44px] items-center rounded-xl transition-colors duration-fast hover:bg-white/[0.06] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
              collapsed ? 'w-11 justify-center px-0' : 'w-full justify-between gap-2 px-1.5 text-left'
            }`}
          >
            <span className="flex min-w-0 items-center gap-2">
              <img
                src="/logo-afhiat-farma-symbol.png"
                alt="Logo Apotek Afhiat Farma"
                width="30"
                height="30"
                className="h-7 w-7 shrink-0 object-contain"
              />
              {!collapsed ? (
                <span className="whitespace-nowrap font-brand text-[12.5px] font-bold leading-4 tracking-[0.02em] text-ink-main">
                  Apotek Afhiat Farma
                </span>
              ) : null}
            </span>
            {!collapsed ? (
              <span
                aria-hidden="true"
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-white/10 bg-white/[0.04] text-ink-muted"
              >
                <PanelLeftClose size={14} strokeWidth={1.6} />
              </span>
            ) : null}
          </button>

          <nav
            className="no-scrollbar mt-5 flex w-full flex-1 flex-col gap-4 overflow-y-auto"
            aria-label="Navigasi utama"
          >
            {MENU_GROUPS.map((group, groupIndex) => (
              <div
                key={group.heading}
                className={
                  collapsed && groupIndex > 0 ? 'border-t border-white/[0.08] pt-3' : undefined
                }
              >
                {!collapsed ? (
                  <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted/80">
                    {group.heading}
                  </p>
                ) : null}
                <div className="flex flex-col gap-1">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const aktif =
                      item.to === '/dasbor'
                        ? lokasi.pathname === '/dasbor'
                        : lokasi.pathname.startsWith(item.to);
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        title={collapsed ? item.label : undefined}
                        aria-label={item.label}
                        className={`group flex items-center rounded-xl transition-colors duration-fast ${
                          collapsed
                            ? 'mx-auto h-11 w-11 justify-center'
                            : 'min-h-[40px] w-full gap-3 px-3 py-2'
                        } ${
                          aktif
                            ? 'bg-brand text-brand-foreground shadow-subtle'
                            : 'text-ink-secondary hover:bg-white/[0.06] hover:text-ink-main'
                        }`}
                      >
                        <Icon
                          size={18}
                          strokeWidth={1.6}
                          className={`shrink-0 ${
                            aktif
                              ? 'text-brand-foreground'
                              : 'text-ink-muted group-hover:text-ink-main'
                          }`}
                        />
                        {!collapsed ? (
                          <span
                            className={`truncate text-body ${
                              aktif ? 'font-semibold text-brand-foreground' : 'font-medium'
                            }`}
                          >
                            {item.label}
                          </span>
                        ) : null}
                      </NavLink>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          <div className="mt-4 w-full border-t border-white/[0.08] pt-4">
            <div
              className={`flex items-center ${collapsed ? 'justify-center' : 'gap-3 px-1.5'}`}
              title={
                collapsed
                  ? `${user?.nama_lengkap || ''} (${user?.role === 'pemilik' ? 'Pemilik / APJ' : 'Pengelola'})`
                  : undefined
              }
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-rose-400/25 bg-brand-subtle text-caption font-bold text-rose-200">
                {inisial(user?.nama_lengkap)}
              </span>
              {!collapsed ? (
                <span className="min-w-0">
                  <span className="block truncate text-body font-semibold text-ink-main">
                    {user?.nama_lengkap}
                  </span>
                  <span className="block truncate text-caption text-ink-muted">
                    {user?.role === 'pemilik' ? 'Pemilik / APJ' : 'Pengelola'}
                  </span>
                </span>
              ) : null}
            </div>
            <button
              type="button"
              onClick={onLogout}
              title={collapsed ? 'Keluar' : undefined}
              aria-label="Keluar"
              className={`mt-3 flex min-h-[40px] items-center rounded-xl border border-white/[0.08] bg-white/[0.04] text-body font-medium text-ink-secondary transition-colors duration-fast hover:bg-white/[0.09] hover:text-ink-main ${
                collapsed ? 'mx-auto h-10 w-11 justify-center px-0' : 'w-full gap-3 px-3 py-2 text-left'
              }`}
            >
              <LogOut size={17} strokeWidth={1.6} className="shrink-0 text-ink-muted" />
              {!collapsed ? <span>Keluar</span> : null}
            </button>
          </div>
        </div>
      </aside>

      {/* Dock bawah mobile: panel mengambang kaca buram dengan kapsul aktif merah */}
      <nav aria-label="Navigasi mobile" className="pointer-events-none fixed inset-x-0 bottom-0 z-30 lg:hidden">
        <div className="flex justify-center px-3 pb-3">
          <div className="pointer-events-auto flex h-[60px] w-full max-w-md items-center justify-around gap-1 rounded-[20px] border border-white/[0.12] bg-canvas-sidebar/[0.58] px-2 shadow-[0_12px_32px_rgba(0,0,0,0.55)] backdrop-blur-xl">
            {MOBILE_DOCK_ITEMS.map((item) => {
              const Icon = item.icon;
              const aktif =
                item.to === '/dasbor'
                  ? lokasi.pathname === '/dasbor'
                  : lokasi.pathname.startsWith(item.to);
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  aria-label={item.label}
                  className={`flex h-11 flex-1 items-center justify-center rounded-xl transition-colors duration-fast ${
                    aktif
                      ? 'bg-brand text-brand-foreground shadow-subtle'
                      : 'text-ink-muted hover:bg-white/[0.06] hover:text-ink-main'
                  }`}
                >
                  <Icon size={18} strokeWidth={1.6} />
                </NavLink>
              );
            })}
          </div>
        </div>
      </nav>
    </>
  );
}
