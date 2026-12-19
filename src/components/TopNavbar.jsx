/**
 * App bar mobile: logo, nama pengguna, dan tombol keluar.
 * Judul halaman & aksi tetap ditangani PageLayout.
 */

import { LogOut } from 'lucide-react';

export default function TopNavbar({ user, onLogout }) {
  return (
    <header className="mb-4 flex items-center justify-between gap-3 lg:hidden">
      <div className="flex min-w-0 items-center gap-2">
        <img
          src="/logo-afhiat-farma-symbol.png"
          alt="Logo Apotek Afhiat Farma"
          width="28"
          height="28"
          className="h-7 w-7 shrink-0 object-contain"
        />
        <div className="min-w-0">
          <p className="truncate font-brand text-[13px] font-bold leading-4 tracking-[0.04em] text-ink-main">
            Apotek Afhiat Farma
          </p>
          <p className="truncate text-caption text-ink-muted">
            {user?.nama_lengkap} • {user?.role === 'pemilik' ? 'Pemilik' : 'Pengelola'}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={onLogout}
        aria-label="Keluar"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/[0.11] bg-canvas-surface/[0.55] text-ink-secondary backdrop-blur-md transition-colors duration-fast hover:text-ink-main"
      >
        <LogOut size={18} strokeWidth={1.5} />
      </button>
    </header>
  );
}
