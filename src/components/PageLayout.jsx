/**
 * Kerangka halaman: judul, subjudul, tombol aksi, dan area konten langsung di atas kanvas
 * tanpa kotak pembungkus luar agar tidak terjadi kotak di dalam kotak.
 */

export default function PageLayout({ title, subtitle, actions, children, footer }) {
  return (
    <section className="min-w-0 max-w-full overflow-x-hidden">
      <header className="flex flex-col gap-3 pb-4 md:flex-row md:items-center md:justify-between md:pb-6">
        <div className="min-w-0">
          <h1 className="text-[20px] font-bold leading-7 text-ink-main md:text-h1">{title}</h1>
          {subtitle ? <p className="mt-1 text-caption text-ink-muted md:mt-1.5 md:text-body">{subtitle}</p> : null}
        </div>
        {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
      </header>
      <div>{children}</div>
      {footer ? <div className="mt-4">{footer}</div> : null}
    </section>
  );
}
