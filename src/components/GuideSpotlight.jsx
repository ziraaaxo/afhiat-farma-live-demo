import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Compass, X } from 'lucide-react';
import { useGuide } from '../context/GuideContext.jsx';

function findVisibleTarget(target) {
  if (!target) return null;
  const escaped =
    typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
      ? CSS.escape(target)
      : target;
  const nodes = document.querySelectorAll(
    `[data-guide-target="${escaped}"], [data-guide="${escaped}"]`
  );
  for (const el of nodes) {
    const box = el.getBoundingClientRect();
    if (box.width > 0 && box.height > 0) return el;
  }
  return null;
}

function isSameRect(a, b) {
  if (!a && !b) return true;
  if (!a || !b) return false;
  return (
    Math.round(a.top) === Math.round(b.top) &&
    Math.round(a.left) === Math.round(b.left) &&
    Math.round(a.width) === Math.round(b.width) &&
    Math.round(a.height) === Math.round(b.height)
  );
}

function isSameStyle(a, b) {
  if (a === b) return true;
  if (!a || !b) return false;
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  return keysA.every((key) => a[key] === b[key]);
}

function computeCardStyle(rect) {
  if (typeof window === 'undefined') return {};
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const dialog = document.querySelector('[role="dialog"]');
  const dialogRect = dialog ? dialog.getBoundingClientRect() : null;

  if (vw >= 880) {
    const cardW = Math.min(360, vw - 32);
    if (dialogRect && dialogRect.width > 0) {
      const spaceRight = vw - dialogRect.right;
      const spaceLeft = dialogRect.left;
      const targetTop = rect
        ? Math.max(16, Math.min(rect.top, vh - 210))
        : Math.max(16, vh - 210);
      if (spaceRight >= 310) {
        const w = Math.min(cardW, spaceRight - 28);
        return {
          left: `${Math.round(dialogRect.right + 16)}px`,
          top: `${Math.round(targetTop)}px`,
          width: `${Math.round(w)}px`,
          transform: 'none',
        };
      }
      if (spaceLeft >= 310) {
        const w = Math.min(cardW, spaceLeft - 28);
        return {
          left: `${Math.round(dialogRect.left - w - 16)}px`,
          top: `${Math.round(targetTop)}px`,
          width: `${Math.round(w)}px`,
          transform: 'none',
        };
      }
    }

    const overlapsBottomRight =
      rect && rect.top + rect.height > vh - 220 && rect.left + rect.width > vw - cardW - 40;
    return {
      right: '20px',
      ...(overlapsBottomRight ? { top: '20px' } : { bottom: '20px' }),
      width: `${cardW}px`,
      transform: 'none',
    };
  }

  const targetInLowerHalf = rect && rect.top + rect.height / 2 > vh * 0.52;
  return {
    left: '50%',
    transform: 'translateX(-50%)',
    width: 'calc(100% - 24px)',
    maxWidth: '440px',
    ...(targetInLowerHalf ? { top: '12px' } : { bottom: '12px' }),
  };
}

export default function GuideSpotlight() {
  const { guide, currentStep, nextStep, prevStep, stopGuide } = useGuide();
  const [rect, setRect] = useState(null);
  const [cardStyle, setCardStyle] = useState(() => computeCardStyle(null));

  useEffect(() => {
    if (!currentStep || !currentStep.target) {
      setRect(null);
      return undefined;
    }

    let cancelled = false;
    let boundEl = null;
    let activeDialog = null;
    let advanceTimer = null;
    let inputDebounce = null;
    let observer = null;
    const isLastStep = guide ? guide.index === guide.steps.length - 1 : true;
    const targetName = currentStep.target;

    const scheduleAdvance = (allowLast = false) => {
      if (cancelled || advanceTimer || (isLastStep && !allowLast)) return;
      if (inputDebounce) {
        window.clearTimeout(inputDebounce);
        inputDebounce = null;
      }
      advanceTimer = window.setTimeout(() => {
        if (!cancelled) nextStep();
      }, 240);
    };

    const isCompositeReady = (el, justSelectedValue = '') => {
      if (targetName === 'stok-masuk-info-supplier') {
        const hasSupplier =
          Boolean(justSelectedValue) ||
          Boolean(el.querySelector('[data-has-value="true"]'));
        const dateEl = el.querySelector('input[type="date"]');
        const hasDate = !dateEl || Boolean(dateEl.value);
        return hasSupplier && hasDate;
      }
      if (targetName === 'stok-masuk-produk-utama') {
        const hasProduct =
          Boolean(justSelectedValue) ||
          Boolean(el.querySelector('[data-has-value="true"]'));
        const qtyEl = el.querySelector('input[type="number"]');
        const hasQty = qtyEl ? Number(qtyEl.value) > 0 : false;
        return hasProduct && hasQty;
      }
      return true;
    };

    const isInputReady = (inputEl) => {
      if (!inputEl) return false;
      if (inputEl.type === 'file') {
        return Boolean(inputEl.files && inputEl.files.length > 0);
      }
      if (inputEl.type === 'number') {
        return Number(inputEl.value) > 0;
      }
      return Boolean(String(inputEl.value || '').trim());
    };

    const handleOptionSelected = (e) => {
      if (!boundEl) return;
      const val = e?.detail?.value;
      if (!val) return;
      if (targetName === 'stok-masuk-info-supplier' || targetName === 'stok-masuk-produk-utama') {
        if (isCompositeReady(boundEl, String(val))) {
          scheduleAdvance();
        }
        return;
      }
      scheduleAdvance();
    };

    const handleStepComplete = (e) => {
      if (e?.detail?.target === targetName) {
        scheduleAdvance(true);
      }
    };

    const handleValueEvent = (e, immediate = false) => {
      if (!boundEl) return;
      const el = e.target;
      if (!el || !['INPUT', 'SELECT', 'TEXTAREA'].includes(el.tagName)) return;

      // Abaikan kotak pencarian di dalam SearchableSelect (ditangani guide:option-selected)
      if (el.closest('[data-guide-control="searchable-select"]') || el.closest('[role="listbox"]')) {
        return;
      }

      if (el.type === 'file') {
        if (isInputReady(el)) scheduleAdvance();
        return;
      }

      if (targetName === 'stok-masuk-info-supplier' || targetName === 'stok-masuk-produk-utama') {
        if (immediate) {
          if (isCompositeReady(boundEl)) scheduleAdvance();
        } else {
          if (inputDebounce) window.clearTimeout(inputDebounce);
          inputDebounce = window.setTimeout(() => {
            if (!cancelled && boundEl && isCompositeReady(boundEl)) {
              scheduleAdvance();
            }
          }, 900);
        }
        return;
      }

      if (!isInputReady(el)) {
        if (inputDebounce) window.clearTimeout(inputDebounce);
        return;
      }

      if (immediate) {
        scheduleAdvance();
      } else {
        if (inputDebounce) window.clearTimeout(inputDebounce);
        inputDebounce = window.setTimeout(() => {
          if (!cancelled && isInputReady(el)) scheduleAdvance();
        }, 1000);
      }
    };

    const handleChange = (e) => handleValueEvent(e, true);
    const handleInput = (e) => {
      const el = e.target;
      if (el && (el.type === 'file' || el.type === 'date' || el.tagName === 'SELECT')) return;
      handleValueEvent(e, false);
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Enter') {
        handleValueEvent(e, true);
      }
    };

    const handleClick = (e) => {
      if (!boundEl) return;
      // Tombol submit menunggu event guide:step-complete setelah API berhasil
      if (boundEl.tagName === 'BUTTON' && boundEl.getAttribute('type') === 'submit') {
        return;
      }
      if (boundEl.tagName === 'BUTTON' || boundEl.tagName === 'A') {
        scheduleAdvance();
        return;
      }
      // SegmentedControl (mis. stok-keluar-alasan)
      const tabBtn = e.target?.closest?.('button[role="tab"]');
      if (tabBtn && boundEl.contains(tabBtn)) {
        scheduleAdvance();
      }
    };

    const unbindElement = () => {
      if (!boundEl) return;
      boundEl.removeEventListener('guide:option-selected', handleOptionSelected);
      boundEl.removeEventListener('change', handleChange);
      boundEl.removeEventListener('input', handleInput);
      boundEl.removeEventListener('keydown', handleKeyDown);
      boundEl.removeEventListener('click', handleClick);
      boundEl = null;
    };

    const bindElement = (el) => {
      if (boundEl === el) return;
      unbindElement();
      boundEl = el;
      if (!el) return;
      el.addEventListener('guide:option-selected', handleOptionSelected);
      el.addEventListener('change', handleChange);
      el.addEventListener('input', handleInput);
      el.addEventListener('keydown', handleKeyDown);
      el.addEventListener('click', handleClick);
    };

    let scrolledOnce = false;
    const updateRect = () => {
      if (cancelled) return false;

      // Jika target sempat berada di dalam modal dan modal tersebut sudah tertutup/unmount, hentikan panduan
      if (activeDialog && !activeDialog.isConnected) {
        cancelled = true;
        unbindElement();
        stopGuide();
        return false;
      }

      const el = findVisibleTarget(targetName);
      if (el) {
        const parentDialog = el.closest('[role="dialog"]');
        if (parentDialog) {
          activeDialog = parentDialog;
        }
        const box = el.getBoundingClientRect();
        const nextRect = {
          top: box.top - 4,
          left: box.left - 4,
          width: box.width + 8,
          height: box.height + 8,
        };
        const nextStyle = computeCardStyle(nextRect);
        setRect((prev) => (isSameRect(prev, nextRect) ? prev : nextRect));
        setCardStyle((prev) => (isSameStyle(prev, nextStyle) ? prev : nextStyle));
        bindElement(el);
        if (!scrolledOnce) {
          scrolledOnce = true;
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        return true;
      }

      unbindElement();
      const fallbackStyle = computeCardStyle(null);
      setRect((prev) => (prev === null ? prev : null));
      setCardStyle((prev) => (isSameStyle(prev, fallbackStyle) ? prev : fallbackStyle));
      return false;
    };

    updateRect();
    observer = new MutationObserver(() => updateRect());
    observer.observe(document.body, { childList: true, subtree: true });

    window.addEventListener('guide:step-complete', handleStepComplete);
    window.addEventListener('resize', updateRect);
    window.addEventListener('scroll', updateRect, true);

    return () => {
      cancelled = true;
      if (advanceTimer) window.clearTimeout(advanceTimer);
      if (inputDebounce) window.clearTimeout(inputDebounce);
      if (observer) observer.disconnect();
      unbindElement();
      window.removeEventListener('guide:step-complete', handleStepComplete);
      window.removeEventListener('resize', updateRect);
      window.removeEventListener('scroll', updateRect, true);
    };
  }, [currentStep, guide, nextStep, stopGuide]);

  if (!guide || !currentStep) return null;

  const isFirst = guide.index === 0;
  const isLast = guide.index === guide.steps.length - 1;
  const bodyText = currentStep.tip || currentStep.description || '';

  return (
    <>
      {rect ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed z-[55] rounded-xl border-2 border-brand shadow-[0_0_0_4px_rgba(220,38,38,0.28)] transition-all duration-fast animate-pulse"
          style={{
            top: `${rect.top}px`,
            left: `${rect.left}px`,
            width: `${rect.width}px`,
            height: `${rect.height}px`,
          }}
        />
      ) : null}

      <aside
        aria-label="Panduan Interaktif"
        style={cardStyle}
        className="fixed z-[60] rounded-2xl border border-white/[0.15] bg-[#161D2C]/95 p-4 text-ink-main shadow-hover backdrop-blur-xl transition-all duration-fast"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand/20 text-brand">
              <Compass size={15} strokeWidth={1.75} />
            </span>
            <span className="text-caption font-semibold uppercase tracking-wide text-brand">
              Langkah {guide.index + 1} / {guide.steps.length}
            </span>
          </div>
          <button
            type="button"
            onClick={stopGuide}
            aria-label="Tutup panduan"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-white/[0.08] hover:text-ink-main"
          >
            <X size={15} strokeWidth={1.75} />
          </button>
        </div>

        <h3 className="mt-2 text-body font-semibold text-ink-main">{currentStep.title}</h3>
        <p className="mt-1 text-caption leading-5 text-ink-secondary">{bodyText}</p>

        <div className="mt-3 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={prevStep}
            disabled={isFirst}
            className="inline-flex h-9 items-center gap-1 rounded-lg border border-white/[0.12] px-3 text-caption font-medium text-ink-secondary transition-colors hover:bg-white/[0.08] disabled:opacity-40"
          >
            <ArrowLeft size={14} strokeWidth={1.75} />
            Kembali
          </button>
          <button
            type="button"
            onClick={nextStep}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand px-3.5 text-caption font-semibold text-brand-foreground transition-colors hover:bg-brand-hover"
          >
            {isLast ? (
              <>
                <Check size={14} strokeWidth={2} />
                Selesai
              </>
            ) : (
              <>
                Lanjut
                <ArrowRight size={14} strokeWidth={1.75} />
              </>
            )}
          </button>
        </div>
      </aside>
    </>
  );
}