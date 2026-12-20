/**
 * Kerangka halaman: judul, subjudul, tombol aksi, dan area konten langsung di atas kanvas
 * tanpa kotak pembungkus luar agar tidak terjadi kotak di dalam kotak.
 */

import { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';

export default function PageLayout({
  title,
  subtitle,
  actions,
  children,
  footer,
  hideMobileBackToTop = false,
}) {
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 300);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <section className="min-w-0 max-w-full overflow-x-clip pb-20 lg:pb-6">
      <header className="flex flex-col gap-3 pb-4 md:flex-row md:items-center md:justify-between md:pb-6">
        <div className="min-w-0">
          <h1 className="text-[20px] font-bold leading-7 text-ink-main md:text-h1">{title}</h1>
          {subtitle ? <p className="mt-1 text-caption text-ink-muted md:mt-1.5 md:text-body">{subtitle}</p> : null}
        </div>
        {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
      </header>
      <div>{children}</div>
      {footer ? <div className="mt-4">{footer}</div> : null}

      {showTop ? (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Kembali ke atas"
          className={`fixed bottom-[130px] right-4 z-30 items-center gap-1.5 rounded-full border border-white/[0.14] bg-[#0F172A] px-3 h-10 text-caption font-semibold text-ink-main shadow-hover transition-colors duration-fast hover:bg-[#1E293B] lg:bottom-[84px] lg:right-6 ${
            hideMobileBackToTop ? 'hidden sm:inline-flex' : 'inline-flex'
          }`}
        >
          <ArrowUp size={15} strokeWidth={2} />
          <span className="hidden sm:inline">Ke Atas</span>
        </button>
      ) : null}
    </section>
  );
}
