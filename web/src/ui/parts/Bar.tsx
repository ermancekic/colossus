type Tone = 'good' | 'fair' | 'poor' | 'cold';

interface BarProps {
  /** Permille. */
  value: number;
  label: string;
  text: string;
  tone?: Tone;
  /** Where the value would go, permille. */
  next?: number;
  /** Part at the end that is out of reach for now, permille. */
  lost?: number;
  /** A notch where something changes, permille. */
  mark?: number;
}

const toneOf = (value: number): Tone => (value >= 500 ? 'good' : value >= 250 ? 'fair' : 'poor');

export function Bar({ value, label, text, tone = toneOf(value), next, lost = 0, mark }: BarProps) {
  const part = (permille: number) => `${Math.min(1000, Math.max(0, permille)) / 10}%`;
  return (
    <span
      className="bar"
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value / 10)}
      aria-valuetext={text}
    >
      <span className="bar-room">
        {lost > 0 && <i className="bar-lost" style={{ width: part(lost) }} />}
        {next !== undefined && next > value && <i className="bar-next" style={{ width: part(next) }} />}
        <i className={`bar-fill ${tone}`} style={{ width: part(value) }} />
        {mark !== undefined && <i className="bar-mark" style={{ left: part(mark) }} />}
      </span>
    </span>
  );
}
