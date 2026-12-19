/**
 * Titik status 6px + label teks (netral atau berwarna standar kontras tinggi di latar gelap).
 * Sesuai docs/tokens.css & docs/DESIGN.md bagian 8.
 */

const TONE_MAP = {
  safe: { dot: 'bg-status-safe', text: 'text-ink-secondary', coloredText: 'text-emerald-400' },
  attention: {
    dot: 'bg-status-attention',
    text: 'text-ink-secondary',
    coloredText: 'text-amber-400',
  },
  return: {
    dot: 'bg-status-return',
    text: 'text-ink-secondary',
    coloredText: 'text-rose-400',
  },
  neutral: { dot: 'bg-ink-muted', text: 'text-ink-muted', coloredText: 'text-ink-muted' },
  brand: { dot: 'bg-brand', text: 'text-rose-400', coloredText: 'text-rose-400' },
};

export default function StatusDot({
  tone = 'neutral',
  label,
  className = '',
  nowrap = false,
  colored = false,
}) {
  const style = TONE_MAP[tone] || TONE_MAP.neutral;
  const textClass = colored ? style.coloredText : style.text;
  return (
    <span className={`inline-flex items-center gap-2 ${nowrap ? 'whitespace-nowrap' : ''} ${className}`}>
      <span
        aria-hidden="true"
        className={`inline-block h-[6px] w-[6px] shrink-0 rounded-full ${style.dot}`}
      />
      {label ? (
        <span className={`${nowrap ? 'whitespace-nowrap' : ''} text-body ${textClass}`}>{label}</span>
      ) : null}
    </span>
  );
}
