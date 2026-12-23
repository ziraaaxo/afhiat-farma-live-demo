/**
 * Halaman Login Pengelola Apotek (gerbang tunggal ADM-01 / STF-01).
 * Interaktif: lampu meja SVG bertali tarik dengan drag/klik + pendar cahaya penuh,
 * ukuran lampu seimbang dengan kartu login kaca buram di sebelahnya (Opsi B).
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Eye, EyeOff, Lock, ShieldCheck, User, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

const IS_STATIC_DEMO = import.meta.env.VITE_STATIC_DEMO === 'true';

const DEMO_ACCOUNTS = [
  {
    username: 'ADM-01',
    password: 'pengelola',
    roleLabel: 'Pemilik / APJ',
    name: 'apt. Siti Rahmawati',
    icon: ShieldCheck,
  },
  {
    username: 'STF-01',
    password: 'staf',
    roleLabel: 'Staf Pengelola',
    name: 'Rian Hidayat',
    icon: UserCheck,
  },
];

const REST = { x: 162, y: 206 };
const MAX_PULL = 56;
const TRIGGER = 24;

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function PullCordLamp({ isOn, onToggle }) {
  const svgRef = useRef(null);
  const pullRef = useRef(null);
  const rafRef = useRef(0);
  const dragRef = useRef({
    active: false,
    fired: false,
    moved: 0,
    grab: { x: 0, y: 0 },
    offset: { x: 0, y: 0 },
  });

  const [cordOffset, setCordOffset] = useState({ x: 0, y: 0 });

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const toSvgPoint = useCallback((clientX, clientY) => {
    const svg = svgRef.current;
    if (!svg) return { x: REST.x, y: REST.y };
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return { x: REST.x, y: REST.y };
    const transformed = pt.matrixTransform(ctm.inverse());
    return { x: transformed.x, y: transformed.y };
  }, []);

  const springBack = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    let vx = 0;
    let vy = 0;
    const step = () => {
      const cur = dragRef.current.offset;
      const fx = -cur.x * 0.22;
      const fy = -cur.y * 0.22;
      vx = (vx + fx) * 0.72;
      vy = (vy + fy) * 0.72;
      const nx = cur.x + vx;
      const ny = cur.y + vy;
      dragRef.current.offset = { x: nx, y: ny };
      setCordOffset({ x: nx, y: ny });

      if (Math.abs(nx) < 0.25 && Math.abs(ny) < 0.25 && Math.abs(vx) < 0.15 && Math.abs(vy) < 0.15) {
        dragRef.current.offset = { x: 0, y: 0 };
        setCordOffset({ x: 0, y: 0 });
        rafRef.current = 0;
        return;
      }
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
  }, []);

  const triggerSpringPull = useCallback(() => {
    dragRef.current.offset = { x: 0, y: 26 };
    setCordOffset({ x: 0, y: 26 });
    springBack();
  }, [springBack]);

  const handlePointerDown = (e) => {
    e.preventDefault();
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    try {
      pullRef.current?.setPointerCapture(e.pointerId);
    } catch (err) {
      // abaikan jika pointer capture tidak tersedia
    }
    const p = toSvgPoint(e.clientX, e.clientY);
    dragRef.current.active = true;
    dragRef.current.fired = false;
    dragRef.current.moved = 0;
    dragRef.current.grab = {
      x: p.x - (REST.x + dragRef.current.offset.x),
      y: p.y - (REST.y + dragRef.current.offset.y),
    };
  };

  const handlePointerMove = (e) => {
    if (!dragRef.current.active) return;
    const p = toSvgPoint(e.clientX, e.clientY);
    const nx = clamp((p.x - dragRef.current.grab.x - REST.x) * 0.35, -10, 10);
    const ny = clamp(p.y - dragRef.current.grab.y - REST.y, 0, MAX_PULL);
    dragRef.current.moved = Math.max(dragRef.current.moved, Math.hypot(nx, ny));
    dragRef.current.offset = { x: nx, y: ny };
    setCordOffset({ x: nx, y: ny });

    if (!dragRef.current.fired && ny >= TRIGGER) {
      dragRef.current.fired = true;
      onToggle();
    }
  };

  const handlePointerUp = () => {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    // Jika pengguna hanya klik/tap singkat tanpa menarik jauh, tetap nyalakan/matikan dengan pantulan
    if (!dragRef.current.fired && dragRef.current.moved < 8) {
      onToggle();
      triggerSpringPull();
      return;
    }
    springBack();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onToggle();
      triggerSpringPull();
    }
  };

  const cordX = REST.x + cordOffset.x;
  const cordY = REST.y + cordOffset.y;

  return (
    <div className="relative flex flex-col items-center justify-center select-none">
      <svg
        ref={svgRef}
        id="lamp-svg"
        viewBox="0 0 240 340"
        className="h-[260px] w-[190px] overflow-visible sm:h-[310px] sm:w-[225px] lg:h-[390px] lg:w-[280px]"
        aria-label="Lampu meja interaktif"
      >
        <defs>
          <linearGradient id="cone-fade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgb(255, 224, 165)" stopOpacity="0.32" />
            <stop offset="48%" stopColor="rgb(245, 198, 120)" stopOpacity="0.12" />
            <stop offset="85%" stopColor="rgb(245, 198, 120)" stopOpacity="0.02" />
            <stop offset="100%" stopColor="rgb(245, 198, 120)" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Kerucut sorotan cahaya */}
        <path
          d="M30 116 L210 116 L300 340 L-60 340 Z"
          fill="url(#cone-fade)"
          style={{
            opacity: isOn ? 1 : 0,
            transition: 'opacity 0.6s cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        />

        {/* Tiang & dudukan lampu */}
        <rect
          x="114"
          y="112"
          width="12"
          height="192"
          style={{
            fill: isOn ? '#F3EFE0' : '#374151',
            transition: 'fill 0.4s cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        />
        <rect
          x="68"
          y="300"
          width="104"
          height="13"
          rx="6.5"
          style={{
            fill: isOn ? '#F3EFE0' : '#374151',
            transition: 'fill 0.4s cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        />

        {/* Kap lampu */}
        <path
          d="M20 112 C20 60 60 28 120 28 C180 28 220 60 220 112 Z"
          style={{
            fill: isOn ? '#FFF8DF' : '#2C3340',
            filter: isOn ? 'drop-shadow(0 0 16px rgba(255, 214, 145, 0.75))' : 'none',
            transition:
              'fill 0.4s cubic-bezier(0.22, 1, 0.36, 1), filter 0.5s cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        />

        {/* Tali & bandul tarik interaktif */}
        <line
          id="cord"
          x1={REST.x}
          y1="112"
          x2={cordX}
          y2={cordY}
          stroke={isOn ? '#C8C2B4' : '#64748B'}
          strokeWidth="2"
          strokeLinecap="round"
        />
        <g
          ref={pullRef}
          id="pull"
          role="switch"
          tabIndex={0}
          aria-checked={isOn}
          aria-label={isOn ? 'Tarik tali untuk mematikan lampu' : 'Tarik tali untuk menyalakan lampu'}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onKeyDown={handleKeyDown}
          className="cursor-grab active:cursor-grabbing focus:outline-none"
        >
          <g id="bead" transform={`translate(${cordX} ${cordY})`}>
            <circle r="22" fill="transparent" />
            <circle
              r="12"
              fill="none"
              stroke={isOn ? 'rgba(255, 214, 145, 0.25)' : 'rgba(148, 163, 184, 0.18)'}
              strokeWidth="1.5"
            />
            <circle
              r="6"
              fill={isOn ? '#EAB354' : '#94A3B8'}
              style={{ transition: 'fill 0.3s ease' }}
            />
          </g>
        </g>
      </svg>

      <p
        className={`mt-2 text-center text-[11px] font-semibold uppercase tracking-[0.18em] transition-colors duration-300 ${
          isOn ? 'text-[#A89F91]' : 'text-ink-muted'
        }`}
      >
        {isOn ? 'Tarik lagi untuk mematikan' : 'Tarik tali untuk menyalakan'}
      </p>
    </div>
  );
}

export default function LoginView() {
  const { login } = useAuth();
  const [isLampOn, setIsLampOn] = useState(IS_STATIC_DEMO);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({ username: '', password: '' });
  const [shaking, setShaking] = useState(false);
  const [errorSeq, setErrorSeq] = useState(0);
  const [loading, setLoading] = useState(false);
  const [quickLoadingUser, setQuickLoadingUser] = useState('');
  const usernameRef = useRef(null);
  const passwordRef = useRef(null);
  const shakeTimerRef = useRef(0);

  useEffect(() => {
    return () => {
      if (shakeTimerRef.current) window.clearTimeout(shakeTimerRef.current);
    };
  }, []);

  const triggerShake = useCallback(() => {
    setErrorSeq((n) => n + 1);
    setShaking(false);
    window.requestAnimationFrame(() => {
      setShaking(true);
      if (shakeTimerRef.current) window.clearTimeout(shakeTimerRef.current);
      shakeTimerRef.current = window.setTimeout(() => setShaking(false), 260);
    });
  }, []);

  const handleToggleLamp = useCallback(() => {
    setIsLampOn((prev) => !prev);
  }, []);

  const handleQuickLogin = async (account) => {
    setError('');
    setFieldErrors({ username: '', password: '' });
    setUsername(account.username);
    setPassword(account.password);
    setLoading(true);
    setQuickLoadingUser(account.username);
    try {
      await login(account.username, account.password);
    } catch (err) {
      setError(err.message || 'Gagal masuk ke akun demo.');
      triggerShake();
    } finally {
      setLoading(false);
      setQuickLoadingUser('');
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    const trimmedUser = username.trim();
    const nextFieldErrors = { username: '', password: '' };

    if (!trimmedUser) {
      nextFieldErrors.username = 'Kode staf wajib diisi.';
    } else if (!/^(ADM|STF)-\d{2}$/i.test(trimmedUser)) {
      nextFieldErrors.username = 'Format kode staf: ADM-01 atau STF-01.';
    }
    if (!password) {
      nextFieldErrors.password = 'Password wajib diisi.';
    }

    if (nextFieldErrors.username || nextFieldErrors.password) {
      setFieldErrors(nextFieldErrors);
      triggerShake();
      if (nextFieldErrors.username) {
        usernameRef.current?.focus();
      } else {
        passwordRef.current?.focus();
      }
      return;
    }

    setFieldErrors({ username: '', password: '' });
    setLoading(true);
    try {
      await login(trimmedUser, password);
    } catch (err) {
      setError(err.message || 'Username atau password tidak sesuai.');
      setPassword('');
      triggerShake();
      window.setTimeout(() => passwordRef.current?.focus(), 0);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#0B0D11] px-5 py-8 sm:py-12">
      {/* Pendar cahaya hangat penuh (200vmax) agar tidak pernah membentuk tepi lingkaran */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed left-1/2 top-[22%] h-[200vmax] w-[200vmax] -translate-x-1/2 -translate-y-1/2 transition-opacity duration-700 lg:left-[34%] lg:top-[35%]"
        style={{
          opacity: isLampOn ? 1 : 0,
          background:
            'radial-gradient(closest-side, rgba(255, 208, 130, 0.22), rgba(255, 208, 130, 0.08) 32%, transparent 68%)',
        }}
      />

      <div className="relative z-10 mx-auto flex w-full max-w-[920px] flex-col items-center justify-center gap-6 lg:grid lg:grid-cols-2 lg:items-center lg:gap-12">
        {/* Kiri (desktop) / Atas (mobile): Lampu Meja Bertali Tarik seukuran kartu login */}
        <PullCordLamp isOn={isLampOn} onToggle={handleToggleLamp} />

        {/* Kanan (desktop) / Bawah (mobile): Kartu Login Kaca Buram */}
        <section
          aria-hidden={!isLampOn}
          className={`w-full max-w-[410px] rounded-[20px] border border-white/[0.12] bg-[#1A1C20]/80 p-6 shadow-[0_24px_60px_rgba(0,0,0,0.65)] backdrop-blur-xl sm:p-8 ${
            isLampOn
              ? 'visible translate-y-0 scale-100 opacity-100 delay-[120ms]'
              : 'pointer-events-none invisible translate-y-[14px] scale-[0.98] opacity-0'
          } ${shaking ? 'animate-login-shake' : ''}`}
          style={{
            transitionProperty: 'opacity, transform, visibility',
            transitionDuration: isLampOn ? '0.5s, 0.5s, 0s' : '0.5s, 0.5s, 0s',
            transitionDelay: isLampOn ? '0.12s, 0.12s, 0s' : '0s, 0s, 0.5s',
            transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          {/* Logo menyatu langsung di atas permukaan kaca gelap tanpa kotak putih */}
          <div className="flex flex-col items-center gap-2 text-center">
            <div className="inline-flex items-center gap-2.5">
              <img
                src="/logo-afhiat-farma-symbol.png"
                alt="Logo Apotek Afhiat Farma"
                width={34}
                height={34}
                className="h-8 w-8 shrink-0 object-contain"
              />
              <span className="font-brand text-[17px] font-bold tracking-[0.02em] text-ink-main">
                Apotek Afhiat Farma
              </span>
            </div>
            <h1 className="mt-1 text-h2 font-bold text-ink-main">Masuk ke Dasbor</h1>
            {IS_STATIC_DEMO ? (
              <span className="mt-0.5 inline-flex items-center rounded-pill border border-amber-300/25 bg-amber-400/10 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-amber-200">
                Mode Demo Portofolio · Data Lokal
              </span>
            ) : null}
          </div>

          <form className="mt-6 space-y-4" onSubmit={handleSubmit} noValidate>
            <label className="block">
              <span className="form-label">Username / Kode Staf</span>
              <span className="relative block">
                <User
                  size={16}
                  strokeWidth={1.5}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted"
                />
                <input
                  ref={usernameRef}
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (fieldErrors.username) setFieldErrors((prev) => ({ ...prev, username: '' }));
                    if (error) setError('');
                  }}
                  placeholder="ADM-01 (apt. Siti Rahmawati)"
                  autoComplete="username"
                  aria-invalid={Boolean(fieldErrors.username || error)}
                  tabIndex={isLampOn ? 0 : -1}
                  className={`h-btn-lg w-full rounded-md border bg-white/[0.06] pl-9 pr-3 text-ink-main placeholder:text-ink-muted/70 transition-colors duration-fast focus:outline-none ${
                    fieldErrors.username || error
                      ? 'border-rose-400/70 focus:border-rose-400'
                      : 'border-white/[0.10] focus:border-brand'
                  }`}
                />
              </span>
              {fieldErrors.username ? (
                <p key={`u-${errorSeq}`} role="alert" className="animate-login-drop mt-1.5 text-caption text-rose-300">
                  {fieldErrors.username}
                </p>
              ) : null}
            </label>

            <label className="block">
              <span className="form-label">Password / PIN</span>
              <span className="relative block">
                <Lock
                  size={16}
                  strokeWidth={1.5}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted"
                />
                <input
                  ref={passwordRef}
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: '' }));
                    if (error) setError('');
                  }}
                  placeholder="Masukkan password"
                  autoComplete="current-password"
                  aria-invalid={Boolean(fieldErrors.password || error)}
                  tabIndex={isLampOn ? 0 : -1}
                  className={`h-btn-lg w-full rounded-md border bg-white/[0.06] pl-9 pr-11 text-ink-main placeholder:text-ink-muted/70 transition-colors duration-fast focus:outline-none ${
                    fieldErrors.password || error
                      ? 'border-rose-400/70 focus:border-rose-400'
                      : 'border-white/[0.10] focus:border-brand'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                  tabIndex={isLampOn ? 0 : -1}
                  className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-ink-muted transition-colors duration-fast hover:text-ink-main"
                >
                  {showPassword ? <EyeOff size={16} strokeWidth={1.5} /> : <Eye size={16} strokeWidth={1.5} />}
                </button>
              </span>
              {fieldErrors.password ? (
                <p key={`p-${errorSeq}`} role="alert" className="animate-login-drop mt-1.5 text-caption text-rose-300">
                  {fieldErrors.password}
                </p>
              ) : null}
            </label>

            {error ? (
              <p
                key={`err-${errorSeq}`}
                role="alert"
                className="animate-login-drop rounded-md border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-body text-rose-200"
              >
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={loading || !isLampOn}
              tabIndex={isLampOn ? 0 : -1}
              className="btn-primary w-full"
            >
              {loading && !quickLoadingUser ? 'Memproses…' : 'Masuk ke Sistem'}
              <ArrowRight size={16} strokeWidth={1.5} />
            </button>

            {IS_STATIC_DEMO ? (
              <div className="pt-2">
                <div className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                  <span className="h-px flex-1 bg-white/[0.10]" />
                  <span>atau akses langsung</span>
                  <span className="h-px flex-1 bg-white/[0.10]" />
                </div>

                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {DEMO_ACCOUNTS.map((account) => {
                    const Icon = account.icon;
                    const isBusy = quickLoadingUser === account.username;
                    return (
                      <button
                        key={account.username}
                        type="button"
                        disabled={loading || !isLampOn}
                        tabIndex={isLampOn ? 0 : -1}
                        onClick={() => handleQuickLogin(account)}
                        className="flex min-h-[44px] items-center gap-2.5 rounded-md border border-white/[0.12] bg-white/[0.06] px-3 py-2 text-left transition-colors duration-fast hover:border-amber-300/40 hover:bg-white/[0.10] disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <Icon size={16} strokeWidth={1.5} className="shrink-0 text-amber-300" aria-hidden="true" />
                        <span className="min-w-0 flex-1 leading-tight">
                          <span className="block truncate text-[13px] font-semibold text-ink-main">
                            {isBusy ? 'Memproses…' : account.username}
                          </span>
                          <span className="block truncate text-[11px] text-ink-muted">
                            {account.roleLabel}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>

                <p className="mt-3 text-center text-caption text-ink-muted">
                  Password manual: <code className="text-ink-secondary">pengelola</code> (ADM-01) ·{' '}
                  <code className="text-ink-secondary">staf</code> (STF-01)
                </p>
              </div>
            ) : (
              <p className="pt-1 text-center text-caption text-ink-muted">
                Akun tersedia: ADM-01 atau STF-01
              </p>
            )}
          </form>
        </section>
      </div>
    </main>
  );
}
